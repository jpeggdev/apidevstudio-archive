//! Request Handlers
//!
//! Implements mock, webhook, and proxy endpoint handlers.

use super::router::RequestContext;
use super::state::AppState;
use crate::models::{
    CallbackConfig, MockSelection, ProxyAuth, ProxyAuthType, ProxyConfig, ProxyMode,
    ResponseConfig, ResponseType, ResponseVariation, WebhookConfig,
};
use crate::template::{process_template_with_strict, TemplateContext};
use crate::validation::{validate_url_not_private, ValidatedUrl};
use axum::{
    http::{HeaderName, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use rand::Rng;
use serde_json::json;
use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;
use tracing::error;

// ============================================================================
// Mock Handler
// ============================================================================

/// Handle mock endpoint requests
pub async fn handle_mock(
    state: &Arc<AppState>,
    endpoint_id: &str,
    config: &ResponseConfig,
    ctx: &RequestContext,
) -> Response {
    // Select response based on type
    let response_config = match config.response_type {
        ResponseType::Static => config.clone(),
        ResponseType::Sequential => select_sequential(state, endpoint_id, config),
        ResponseType::Random => select_random(config),
        ResponseType::Conditional => select_conditional(config, ctx),
    };

    // Apply delay if configured
    if let Some(delay) = response_config.delay {
        if delay > 0 {
            tokio::time::sleep(Duration::from_millis(delay)).await;
        }
    }

    // Build template context with environment variables
    let template_ctx = TemplateContext {
        params: ctx.params.clone(),
        query: ctx.query.clone(),
        body: ctx.body.clone(),
        headers: ctx.headers.clone(),
        env: state.get_env_vars(),
    };

    // Process template with per-endpoint strict mode setting
    let body = match process_template_with_strict(
        &response_config.body,
        &template_ctx,
        response_config.strict_templates,
    ) {
        Ok(rendered) => rendered,
        Err(e) => {
            // Log full error internally but don't expose details to client
            error!("Template error: {}", e);
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({
                    "error": "Template processing failed"
                })),
            )
                .into_response();
        }
    };

    // Build response with headers
    let mut response = Response::builder()
        .status(StatusCode::from_u16(response_config.status_code).unwrap_or(StatusCode::OK));

    // Add headers (with env var substitution)
    let env_vars = state.get_env_vars();
    for (key, value) in &response_config.headers {
        let resolved_value = substitute_env_vars(value, &env_vars);
        if let (Ok(name), Ok(val)) = (
            HeaderName::try_from(key.as_str()),
            HeaderValue::try_from(resolved_value.as_str()),
        ) {
            response = response.header(name, val);
        }
    }

    // Fire callbacks (async, fire-and-forget)
    if let Some(callbacks) = response_config.callbacks {
        if !callbacks.is_empty() {
            fire_callbacks(
                callbacks,
                env_vars.clone(),
                template_ctx,
                response_config.strict_templates,
            );
        }
    }

    // Execute any active flows triggered by this endpoint
    state.execute_flows_for_endpoint(endpoint_id, env_vars);

    response
        .body(axum::body::Body::from(body))
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

/// Fire callbacks asynchronously after responding (fire-and-forget)
fn fire_callbacks(
    callbacks: Vec<CallbackConfig>,
    env_vars: HashMap<String, String>,
    template_ctx: TemplateContext,
    strict_templates: bool,
) {
    for callback in callbacks {
        let env = env_vars.clone();
        let ctx = template_ctx.clone();
        tokio::spawn(async move {
            // Apply delay
            if callback.delay_ms > 0 {
                tokio::time::sleep(Duration::from_millis(callback.delay_ms)).await;
            }

            // Substitute env vars in URL
            let resolved_url = substitute_env_vars(&callback.url, &env);

            // SSRF protection
            let validated = match validate_url_not_private(&resolved_url) {
                Ok(v) => v,
                Err(e) => {
                    error!("Callback blocked (SSRF protection): {}", e);
                    return;
                }
            };

            // Process body template
            let body = match process_template_with_strict(&callback.body, &ctx, strict_templates) {
                Ok(rendered) => rendered,
                Err(e) => {
                    error!("Callback template error: {}", e);
                    callback.body.clone()
                }
            };

            // Build client with pinned DNS
            let mut client_builder =
                reqwest::Client::builder().timeout(Duration::from_millis(30_000));
            for addr in &validated.validated_addrs {
                client_builder = client_builder.resolve(&validated.host, *addr);
            }
            let client = match client_builder.build() {
                Ok(c) => c,
                Err(e) => {
                    error!("Failed to build callback HTTP client: {}", e);
                    return;
                }
            };

            // Build request
            let mut request = match callback.method.to_uppercase().as_str() {
                "GET" => client.get(&validated.url),
                "POST" => client.post(&validated.url),
                "PUT" => client.put(&validated.url),
                "PATCH" => client.patch(&validated.url),
                "DELETE" => client.delete(&validated.url),
                _ => client.post(&validated.url),
            };

            // Add headers with env var substitution
            for (key, value) in &callback.headers {
                let resolved_value = substitute_env_vars(value, &env);
                if let (Ok(name), Ok(val)) = (
                    reqwest::header::HeaderName::try_from(key.as_str()),
                    reqwest::header::HeaderValue::try_from(resolved_value.as_str()),
                ) {
                    request = request.header(name, val);
                }
            }

            // Add body
            if !body.is_empty() {
                request = request.body(body);
            }

            if let Err(e) = request.send().await {
                error!("Callback to {} failed: {}", validated.url, e);
            }
        });
    }
}

/// Select sequential response variation
fn select_sequential(
    state: &Arc<AppState>,
    endpoint_id: &str,
    config: &ResponseConfig,
) -> ResponseConfig {
    let variations = config.variations.as_ref();

    if let Some(variations) = variations {
        if !variations.is_empty() {
            let counter = state.next_sequential(endpoint_id);
            let index = counter % variations.len();
            return variation_to_config(&variations[index], config);
        }
    }

    config.clone()
}

/// Select random response variation
fn select_random(config: &ResponseConfig) -> ResponseConfig {
    let variations = config.variations.as_ref();

    if let Some(variations) = variations {
        if !variations.is_empty() {
            // Check if weights are used
            let has_weights = variations.iter().any(|v| v.weight.is_some());

            if has_weights {
                let total_weight: u32 = variations
                    .iter()
                    .map(|v| v.weight.unwrap_or(0) as u32)
                    .sum();

                if total_weight > 0 {
                    let mut rng = rand::thread_rng();
                    let mut random = rng.gen_range(0..total_weight);

                    for variation in variations {
                        let weight = variation.weight.unwrap_or(0) as u32;
                        if random < weight {
                            return variation_to_config(variation, config);
                        }
                        random -= weight;
                    }
                }
            }

            // Random selection without weights
            let mut rng = rand::thread_rng();
            let index = rng.gen_range(0..variations.len());
            return variation_to_config(&variations[index], config);
        }
    }

    config.clone()
}

/// Select conditional response variation based on request
fn select_conditional(config: &ResponseConfig, ctx: &RequestContext) -> ResponseConfig {
    let variations = config.variations.as_ref();

    if let Some(variations) = variations {
        for variation in variations {
            if let Some(condition) = &variation.condition {
                if evaluate_condition(condition, ctx) {
                    return variation_to_config(variation, config);
                }
            }
        }
    }

    config.clone()
}

/// Evaluate a simple condition string
/// Supports: params.id == "value", query.status == "value", body.field == "value"
fn evaluate_condition(condition: &str, ctx: &RequestContext) -> bool {
    // Parse condition: "source.key == 'value'" or "source.key == \"value\""
    let parts: Vec<&str> = condition.split("==").collect();
    if parts.len() != 2 {
        return false;
    }

    let left = parts[0].trim();
    let right = parts[1].trim().trim_matches(|c| c == '"' || c == '\'');

    // Parse left side: "source.key"
    let left_parts: Vec<&str> = left.split('.').collect();
    if left_parts.len() != 2 {
        return false;
    }

    let source = left_parts[0];
    let key = left_parts[1];

    let value = match source {
        "params" => ctx.params.get(key).map(|s| s.as_str()),
        "query" => ctx.query.get(key).map(|s| s.as_str()),
        "body" => ctx.body.get(key).and_then(|v| v.as_str()),
        "headers" => ctx.headers.get(key).map(|s| s.as_str()),
        _ => None,
    };

    value == Some(right)
}

/// Convert a variation to a full response config
fn variation_to_config(variation: &ResponseVariation, base: &ResponseConfig) -> ResponseConfig {
    ResponseConfig {
        response_type: ResponseType::Static,
        status_code: variation.status_code,
        headers: variation.headers.clone(),
        body: variation.body.clone(),
        delay: variation.delay.or(base.delay),
        variations: None,
        strict_templates: base.strict_templates,
        callbacks: variation.callbacks.clone().or(base.callbacks.clone()),
    }
}

// ============================================================================
// Webhook Handler
// ============================================================================

/// Handle webhook endpoint requests
pub async fn handle_webhook(
    state: &Arc<AppState>,
    config: &WebhookConfig,
    ctx: &RequestContext,
) -> Response {
    // Forward request if configured (fire and forget)
    if let Some(forward_to) = &config.forward_to {
        // SSRF protection: block forwarding to private/internal addresses
        // Returns validated IPs to prevent DNS rebinding TOCTOU attacks
        match validate_url_not_private(forward_to) {
            Err(e) => {
                error!("Webhook forwarding blocked (SSRF protection): {}", e);
                // Continue to auto-respond even if forwarding is blocked
            }
            Ok(validated) => {
                let method = ctx.method.clone();
                let headers = if config.forward_headers {
                    ctx.headers.clone()
                } else {
                    HashMap::new()
                };
                let body = ctx.body_raw.clone();
                let timeout_ms = state.webhook_timeout_ms();

                // Spawn async task for forwarding with pinned DNS
                tokio::spawn(async move {
                    if let Err(e) =
                        forward_request_validated(&validated, &method, headers, body, timeout_ms)
                            .await
                    {
                        error!("Failed to forward webhook to {}: {}", validated.url, e);
                    }
                });
            }
        }
    }

    // Auto-respond
    if config.auto_respond {
        let body = config
            .response_body
            .clone()
            .unwrap_or_else(|| r#"{"received": true}"#.to_string());

        Response::builder()
            .status(StatusCode::OK)
            .header("content-type", "application/json")
            .body(axum::body::Body::from(body))
            .unwrap_or_else(|_| StatusCode::OK.into_response())
    } else {
        (StatusCode::OK, Json(json!({"received": true}))).into_response()
    }
}

/// Forward a request using pre-validated addresses (prevents DNS rebinding)
async fn forward_request_validated(
    validated: &ValidatedUrl,
    method: &str,
    headers: HashMap<String, String>,
    body: String,
    timeout_ms: u64,
) -> Result<(), String> {
    // Build client with pinned DNS to prevent TOCTOU DNS rebinding attacks
    let mut client_builder = reqwest::Client::builder().timeout(Duration::from_millis(timeout_ms));

    // Pin all validated addresses for this host
    for addr in &validated.validated_addrs {
        client_builder = client_builder.resolve(&validated.host, *addr);
    }

    let client = client_builder
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {}", e))?;

    let mut request = match method {
        "GET" => client.get(&validated.url),
        "POST" => client.post(&validated.url),
        "PUT" => client.put(&validated.url),
        "PATCH" => client.patch(&validated.url),
        "DELETE" => client.delete(&validated.url),
        _ => client.post(&validated.url),
    };

    // Add headers
    for (key, value) in headers {
        if let Ok(name) = reqwest::header::HeaderName::try_from(key.as_str()) {
            if let Ok(val) = reqwest::header::HeaderValue::try_from(value.as_str()) {
                request = request.header(name, val);
            }
        }
    }

    // Add body if not empty
    if !body.is_empty() {
        request = request.body(body);
    }

    request.send().await.map_err(|e| {
        if e.is_timeout() {
            format!("Request timed out after {}ms", timeout_ms)
        } else {
            e.to_string()
        }
    })?;

    Ok(())
}

// ============================================================================
// Proxy Handler
// ============================================================================

/// Handle proxy endpoint requests
pub async fn handle_proxy(
    state: &Arc<AppState>,
    endpoint_id: &str,
    config: &ProxyConfig,
    ctx: &RequestContext,
) -> Response {
    // Check if mock mode
    if matches!(config.mode, ProxyMode::Mock) {
        return handle_proxy_mock(state, endpoint_id, config, ctx).await;
    }

    // Live proxy mode
    handle_proxy_live(state, endpoint_id, config, ctx).await
}

/// Handle proxy in mock mode - return recorded responses
async fn handle_proxy_mock(
    state: &Arc<AppState>,
    endpoint_id: &str,
    config: &ProxyConfig,
    ctx: &RequestContext,
) -> Response {
    let recordings = state.get_recordings(endpoint_id);

    if recordings.is_empty() {
        return (
            StatusCode::NOT_FOUND,
            Json(json!({
                "error": "No recordings available",
                "message": "This proxy endpoint is in mock mode but has no recorded responses."
            })),
        )
            .into_response();
    }

    // Select recording based on mock_selection
    let recording = match config.mock_selection {
        MockSelection::MostRecent => recordings.first(),
        MockSelection::Random => {
            let mut rng = rand::thread_rng();
            let idx = rng.gen_range(0..recordings.len());
            recordings.get(idx)
        }
        MockSelection::Sequential => {
            let counter = state.next_sequential(endpoint_id);
            let idx = counter % recordings.len();
            recordings.get(idx)
        }
        MockSelection::MatchField => {
            // Find matching recording based on config.mock_match
            if let Some(match_config) = &config.mock_match {
                find_matching_recording(
                    &recordings,
                    &match_config.request_field,
                    &match_config.response_field,
                    ctx,
                )
            } else {
                recordings.first()
            }
        }
    };

    // Execute any active flows triggered by this endpoint
    let env_vars = state.get_env_vars();
    state.execute_flows_for_endpoint(endpoint_id, env_vars);

    match recording {
        Some(rec) => {
            let mut response = Response::builder()
                .status(StatusCode::from_u16(rec.status_code).unwrap_or(StatusCode::OK));

            // Add response headers (skip problematic ones)
            for (key, value) in &rec.response_headers {
                let lower_key = key.to_lowercase();
                if lower_key != "transfer-encoding"
                    && lower_key != "content-length"
                    && lower_key != "content-encoding"
                {
                    if let (Ok(name), Ok(val)) = (
                        HeaderName::try_from(key.as_str()),
                        HeaderValue::try_from(value.as_str()),
                    ) {
                        response = response.header(name, val);
                    }
                }
            }

            let body = rec.response_body.clone().unwrap_or_default();
            response
                .body(axum::body::Body::from(body))
                .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
        }
        None => (
            StatusCode::NOT_FOUND,
            Json(json!({
                "error": "No matching recording found",
                "message": "Mock mode could not find a recording matching this request."
            })),
        )
            .into_response(),
    }
}

/// Find a recording that matches the request based on field matching
fn find_matching_recording<'a>(
    recordings: &'a [crate::models::Request],
    request_field: &str,
    response_field: &str,
    ctx: &RequestContext,
) -> Option<&'a crate::models::Request> {
    // Get value from request
    let request_value = get_nested_value_from_context(ctx, request_field)?;

    for recording in recordings {
        if let Some(body) = &recording.response_body {
            if let Ok(json) = serde_json::from_str::<serde_json::Value>(body) {
                if let Some(response_value) = get_nested_value(&json, response_field) {
                    if response_value == request_value {
                        return Some(recording);
                    }
                }
            }
        }
    }

    None
}

/// Get a nested value from request context
fn get_nested_value_from_context(ctx: &RequestContext, path: &str) -> Option<String> {
    let parts: Vec<&str> = path.split('.').collect();
    if parts.len() != 2 {
        return None;
    }

    let source = parts[0];
    let key = parts[1];

    match source {
        "params" => ctx.params.get(key).cloned(),
        "query" => ctx.query.get(key).cloned(),
        "body" => ctx.body.get(key).and_then(|v| {
            if v.is_string() {
                v.as_str().map(|s| s.to_string())
            } else {
                Some(v.to_string())
            }
        }),
        "headers" => ctx.headers.get(key).cloned(),
        _ => None,
    }
}

/// Get a nested value from JSON
fn get_nested_value(json: &serde_json::Value, path: &str) -> Option<String> {
    let parts: Vec<&str> = path.split('.').collect();
    let mut current = json;

    for part in parts {
        current = current.get(part)?;
    }

    if current.is_string() {
        current.as_str().map(|s| s.to_string())
    } else {
        Some(current.to_string())
    }
}

/// Create a redirect policy that validates each redirect destination against SSRF blocklist.
/// This prevents redirect-based SSRF attacks where a public URL redirects to a private IP.
fn create_ssrf_safe_redirect_policy(max_redirects: usize) -> reqwest::redirect::Policy {
    reqwest::redirect::Policy::custom(move |attempt| {
        // Check redirect count
        if attempt.previous().len() >= max_redirects {
            return attempt.error(format!("too many redirects (max: {})", max_redirects));
        }

        // Validate the redirect URL against SSRF blocklist
        let url = attempt.url();
        let url_str = url.as_str();

        if let Err(e) = validate_url_not_private(url_str) {
            return attempt.error(format!("redirect blocked (SSRF protection): {}", e));
        }

        // Allow the redirect
        attempt.follow()
    })
}

/// Substitute `{{env.VAR_NAME}}` patterns in a string with environment variable values
pub(crate) fn substitute_env_vars(template: &str, env_vars: &HashMap<String, String>) -> String {
    if env_vars.is_empty() || !template.contains("{{env.") {
        return template.to_string();
    }

    let re = regex::Regex::new(r"\{\{env\.([^}]+)\}\}").unwrap();
    re.replace_all(template, |caps: &regex::Captures| {
        let var_name = &caps[1];
        env_vars.get(var_name).cloned().unwrap_or_default()
    })
    .to_string()
}

/// Resolve a path rewrite template by substituting `{param}` placeholders
/// from extracted path parameters, then `{{env.VAR}}` from environment variables.
fn resolve_path_rewrite(
    template: &str,
    params: &HashMap<String, String>,
    env_vars: &HashMap<String, String>,
) -> String {
    // First substitute {param} placeholders from path parameters
    let mut result = template.to_string();
    for (key, value) in params {
        let placeholder = format!("{{{}}}", key);
        result = result.replace(&placeholder, value);
    }
    // Then substitute {{env.VAR}} patterns
    substitute_env_vars(&result, env_vars)
}

/// Handle proxy in live mode - forward to target and optionally record
async fn handle_proxy_live(
    state: &Arc<AppState>,
    endpoint_id: &str,
    config: &ProxyConfig,
    ctx: &RequestContext,
) -> Response {
    // Substitute environment variables in target URL
    let env_vars = state.get_env_vars();
    let resolved_target_url = substitute_env_vars(&config.target_url, &env_vars);

    // SSRF protection: block proxying to private/internal addresses
    // Get validated addresses to pin DNS and prevent TOCTOU attacks
    let validated = match validate_url_not_private(&resolved_target_url) {
        Err(e) => {
            error!("Proxy blocked (SSRF protection): {}", e);
            return (
                StatusCode::FORBIDDEN,
                Json(json!({
                    "error": "Proxy target blocked",
                    "message": "Cannot proxy to private/internal addresses"
                })),
            )
                .into_response();
        }
        Ok(v) => v,
    };

    // Create redirect policy with SSRF protection on redirect destinations
    let redirect_policy = if config.follow_redirects {
        create_ssrf_safe_redirect_policy(config.max_redirects as usize)
    } else {
        reqwest::redirect::Policy::none()
    };

    // Build client with pinned DNS to prevent TOCTOU DNS rebinding attacks
    let mut client_builder = reqwest::Client::builder()
        .timeout(Duration::from_millis(config.timeout))
        .redirect(redirect_policy);

    // Pin all validated addresses for the target host
    for addr in &validated.validated_addrs {
        client_builder = client_builder.resolve(&validated.host, *addr);
    }

    let client = client_builder
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());

    // Build target URL (using resolved URL with env vars substituted)
    let target_url = match &config.path_rewrite {
        Some(rewrite) if !rewrite.is_empty() => {
            let rewritten = resolve_path_rewrite(rewrite, &ctx.params, &env_vars);
            format!("{}{}", resolved_target_url, rewritten)
        }
        _ => format!("{}{}", resolved_target_url, ctx.path),
    };

    // Build request
    let mut request = match ctx.method.as_str() {
        "GET" => client.get(&target_url),
        "POST" => client.post(&target_url),
        "PUT" => client.put(&target_url),
        "PATCH" => client.patch(&target_url),
        "DELETE" => client.delete(&target_url),
        "HEAD" => client.head(&target_url),
        "OPTIONS" => client.request(reqwest::Method::OPTIONS, &target_url),
        _ => client.get(&target_url),
    };

    // Add query parameters
    if !ctx.query.is_empty() {
        request = request.query(&ctx.query);
    }

    // Add headers (except host unless preserve_host_header)
    for (key, value) in &ctx.headers {
        let lower_key = key.to_lowercase();
        if lower_key == "host" && !config.preserve_host_header {
            continue;
        }
        if let Ok(name) = reqwest::header::HeaderName::try_from(key.as_str()) {
            if let Ok(val) = reqwest::header::HeaderValue::try_from(value.as_str()) {
                request = request.header(name, val);
            }
        }
    }

    // Add authentication (with env var substitution)
    if let Some(auth) = &config.auth {
        request = apply_auth(request, auth, &env_vars);
    }

    // Add body
    if !ctx.body_raw.is_empty() {
        request = request.body(ctx.body_raw.clone());
    }

    // Send request
    let start = std::time::Instant::now();
    let response = match request.send().await {
        Ok(resp) => resp,
        Err(e) => {
            error!("Proxy error: {}", e);
            return (
                StatusCode::BAD_GATEWAY,
                Json(json!({
                    "error": "Proxy error",
                    "message": e.to_string()
                })),
            )
                .into_response();
        }
    };

    let duration = start.elapsed().as_millis() as u64;
    let status = response.status();
    let response_headers: HashMap<String, String> = response
        .headers()
        .iter()
        .filter_map(|(k, v)| {
            v.to_str()
                .ok()
                .map(|val| (k.as_str().to_string(), val.to_string()))
        })
        .collect();

    let body_bytes = response.bytes().await.unwrap_or_default();
    let body_str = String::from_utf8_lossy(&body_bytes).to_string();

    // Record response if enabled
    // NOTE: Recordings go to local.db (not project.db) because they contain
    // sensitive data like auth headers, cookies, and tokens.
    if config.record_responses {
        if let Some(local_db) = state.local_database() {
            let recording = crate::models::LoggedRequest {
                project_id: state.project_id().unwrap_or("").to_string(),
                endpoint_id: Some(endpoint_id.to_string()),
                method: ctx.method.clone(),
                path: ctx.path.clone(),
                query: ctx.query.clone(),
                headers: ctx.headers.clone(),
                body: if ctx.body_raw.is_empty() {
                    None
                } else {
                    Some(ctx.body_raw.clone())
                },
                status_code: status.as_u16(),
                response_headers: response_headers.clone(),
                response_body: Some(body_str.clone()),
                ip: ctx.ip.clone(),
                forwarded_for: ctx.forwarded_for.clone(),
                session_id: Some(state.get_or_create_session_id()),
                duration,
            };

            // Log as recording (is_recording = true)
            if let Err(e) = local_db.log_recording(recording) {
                error!("Failed to save recording: {}", e);
            }
        }
    }

    // Build response
    let mut builder = Response::builder().status(status);

    // Add headers (skip problematic ones)
    for (key, value) in response_headers {
        let lower_key = key.to_lowercase();
        if lower_key != "transfer-encoding" && lower_key != "content-encoding" {
            if let (Ok(name), Ok(val)) = (
                HeaderName::try_from(key.as_str()),
                HeaderValue::try_from(value.as_str()),
            ) {
                builder = builder.header(name, val);
            }
        }
    }

    builder
        .body(axum::body::Body::from(body_bytes.to_vec()))
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

/// Apply authentication to a request (with env var substitution for auth values)
fn apply_auth(
    mut request: reqwest::RequestBuilder,
    auth: &ProxyAuth,
    env_vars: &HashMap<String, String>,
) -> reqwest::RequestBuilder {
    match auth.auth_type {
        ProxyAuthType::Bearer => {
            if let Some(token) = &auth.token {
                let resolved = substitute_env_vars(token, env_vars);
                request = request.bearer_auth(resolved);
            }
        }
        ProxyAuthType::Basic => {
            if let (Some(username), Some(password)) = (&auth.username, &auth.password) {
                let resolved_user = substitute_env_vars(username, env_vars);
                let resolved_pass = substitute_env_vars(password, env_vars);
                request = request.basic_auth(resolved_user, Some(resolved_pass));
            }
        }
        ProxyAuthType::ApiKey => {
            if let (Some(header_name), Some(token)) = (&auth.header_name, &auth.token) {
                let resolved_token = substitute_env_vars(token, env_vars);
                if let Ok(name) = reqwest::header::HeaderName::try_from(header_name.as_str()) {
                    if let Ok(val) = reqwest::header::HeaderValue::try_from(resolved_token.as_str())
                    {
                        request = request.header(name, val);
                    }
                }
            }
        }
    }
    request
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_evaluate_condition_params() {
        let ctx = RequestContext {
            method: "GET".to_string(),
            path: "/api/users/1".to_string(),
            params: [("id".to_string(), "1".to_string())].into(),
            query: HashMap::new(),
            headers: HashMap::new(),
            body: serde_json::Value::Null,
            body_raw: String::new(),
            ip: "127.0.0.1".to_string(),
            forwarded_for: None,
        };

        assert!(evaluate_condition("params.id == \"1\"", &ctx));
        assert!(evaluate_condition("params.id == '1'", &ctx));
        assert!(!evaluate_condition("params.id == \"2\"", &ctx));
    }

    #[test]
    fn test_evaluate_condition_query() {
        let ctx = RequestContext {
            method: "GET".to_string(),
            path: "/api/users".to_string(),
            params: HashMap::new(),
            query: [("status".to_string(), "active".to_string())].into(),
            headers: HashMap::new(),
            body: serde_json::Value::Null,
            body_raw: String::new(),
            ip: "127.0.0.1".to_string(),
            forwarded_for: None,
        };

        assert!(evaluate_condition("query.status == \"active\"", &ctx));
        assert!(!evaluate_condition("query.status == \"inactive\"", &ctx));
    }

    #[test]
    fn test_create_ssrf_safe_redirect_policy() {
        // Verify the policy can be created with various max_redirects values
        let _policy_10 = create_ssrf_safe_redirect_policy(10);
        let _policy_5 = create_ssrf_safe_redirect_policy(5);
        let _policy_0 = create_ssrf_safe_redirect_policy(0);
        // Policy creation should not panic
    }

    #[test]
    fn test_proxy_config_default_max_redirects() {
        // Verify that deserializing a ProxyConfig without max_redirects uses default of 10
        let json = r#"{
            "target_url": "https://example.com",
            "change_origin": true,
            "preserve_host_header": false,
            "follow_redirects": true,
            "timeout": 30000,
            "record_responses": false
        }"#;

        let config: ProxyConfig = serde_json::from_str(json).unwrap();
        assert_eq!(config.max_redirects, 10);
    }

    #[test]
    fn test_proxy_config_custom_max_redirects() {
        // Verify that max_redirects can be customized
        let json = r#"{
            "target_url": "https://example.com",
            "change_origin": true,
            "preserve_host_header": false,
            "follow_redirects": true,
            "max_redirects": 5,
            "timeout": 30000,
            "record_responses": false
        }"#;

        let config: ProxyConfig = serde_json::from_str(json).unwrap();
        assert_eq!(config.max_redirects, 5);
    }

    #[test]
    fn test_resolve_path_rewrite_basic() {
        let params: HashMap<String, String> =
            [("id".to_string(), "42".to_string())].into();
        let env_vars = HashMap::new();

        let result = resolve_path_rewrite("/posts/{id}/comments", &params, &env_vars);
        assert_eq!(result, "/posts/42/comments");
    }

    #[test]
    fn test_resolve_path_rewrite_multiple_params() {
        let params: HashMap<String, String> = [
            ("userId".to_string(), "5".to_string()),
            ("postId".to_string(), "99".to_string()),
        ]
        .into();
        let env_vars = HashMap::new();

        let result =
            resolve_path_rewrite("/users/{userId}/posts/{postId}", &params, &env_vars);
        assert_eq!(result, "/users/5/posts/99");
    }

    #[test]
    fn test_resolve_path_rewrite_with_env_vars() {
        let params: HashMap<String, String> =
            [("id".to_string(), "1".to_string())].into();
        let env_vars: HashMap<String, String> =
            [("API_VERSION".to_string(), "v3".to_string())].into();

        let result = resolve_path_rewrite(
            "/{{env.API_VERSION}}/items/{id}",
            &params,
            &env_vars,
        );
        assert_eq!(result, "/v3/items/1");
    }

    #[test]
    fn test_resolve_path_rewrite_no_placeholders() {
        let params = HashMap::new();
        let env_vars = HashMap::new();

        let result = resolve_path_rewrite("/static/path", &params, &env_vars);
        assert_eq!(result, "/static/path");
    }

    #[test]
    fn test_resolve_path_rewrite_missing_param_left_as_is() {
        let params = HashMap::new();
        let env_vars = HashMap::new();

        let result = resolve_path_rewrite("/posts/{id}/comments", &params, &env_vars);
        assert_eq!(result, "/posts/{id}/comments");
    }

    #[test]
    fn test_proxy_config_path_rewrite_serde_default() {
        // path_rewrite should default to None when not present
        let json = r#"{
            "target_url": "https://example.com",
            "change_origin": true,
            "preserve_host_header": false,
            "follow_redirects": true,
            "timeout": 30000,
            "record_responses": false
        }"#;

        let config: ProxyConfig = serde_json::from_str(json).unwrap();
        assert!(config.path_rewrite.is_none());
    }

    #[test]
    fn test_proxy_config_path_rewrite_serde_with_value() {
        let json = r#"{
            "target_url": "https://example.com",
            "change_origin": true,
            "preserve_host_header": false,
            "follow_redirects": true,
            "timeout": 30000,
            "record_responses": false,
            "path_rewrite": "/v2/items/{id}"
        }"#;

        let config: ProxyConfig = serde_json::from_str(json).unwrap();
        assert_eq!(config.path_rewrite, Some("/v2/items/{id}".to_string()));
    }
}
