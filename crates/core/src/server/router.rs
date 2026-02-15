//! Request Router
//!
//! Handles incoming HTTP requests and routes them to appropriate handlers
//! based on endpoint type (mock, webhook, proxy).

use super::handlers::{handle_mock, handle_proxy, handle_webhook};
use super::state::AppState;
use crate::models::{EndpointConfig, EndpointType, LoggedRequest};
use axum::{
    extract::{ConnectInfo, Request, State},
    http::{HeaderMap, Method, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;
use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Instant;
use tracing::error;

/// Main request handler - routes to appropriate handler based on endpoint type
pub async fn handle_request(
    State(state): State<Arc<AppState>>,
    connect_info: Option<ConnectInfo<SocketAddr>>,
    method: Method,
    headers: HeaderMap,
    request: Request,
) -> Response {
    let start = Instant::now();
    let path = request.uri().path().to_string();
    let query_string = request.uri().query().unwrap_or("");
    let method_str = method.to_string();

    // Parse query parameters
    let query: HashMap<String, String> = url::form_urlencoded::parse(query_string.as_bytes())
        .into_owned()
        .collect();

    // Extract headers
    let request_headers: HashMap<String, String> = headers
        .iter()
        .filter_map(|(k, v)| {
            v.to_str()
                .ok()
                .map(|val| (k.as_str().to_string(), val.to_string()))
        })
        .collect();

    // Get direct connection IP (from socket) - this is the actual client IP
    let remote_ip = connect_info
        .map(|ci| ci.0.ip().to_string())
        .unwrap_or_else(|| "127.0.0.1".to_string());

    // Get X-Forwarded-For header value (informational only, not trusted for security decisions)
    let forwarded_for = headers
        .get("x-forwarded-for")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string());

    // Extract body
    let body_bytes = match axum::body::to_bytes(request.into_body(), 10 * 1024 * 1024).await {
        Ok(bytes) => bytes,
        Err(e) => {
            error!("Failed to read request body: {}", e);
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({"error": "Failed to read request body"})),
            )
                .into_response();
        }
    };

    let body_str = String::from_utf8_lossy(&body_bytes).to_string();
    let body_json: serde_json::Value =
        serde_json::from_str(&body_str).unwrap_or(serde_json::Value::Null);

    // Find matching endpoint
    let endpoint_match = state.find_endpoint(&method_str, &path);

    if endpoint_match.is_none() {
        let duration = start.elapsed().as_millis() as u64;
        let response_body_str = serde_json::to_string(
            &json!({"error": "Endpoint not found", "method": &method_str, "path": &path}),
        )
        .unwrap_or_default();

        state.log_request(LoggedRequest {
            project_id: state.project_id().unwrap_or("").to_string(),
            endpoint_id: None,
            method: method_str.clone(),
            path: path.clone(),
            query,
            headers: request_headers,
            body: if body_str.is_empty() {
                None
            } else {
                Some(body_str)
            },
            status_code: 404,
            response_headers: HashMap::from([(
                "content-type".to_string(),
                "application/json".to_string(),
            )]),
            response_body: Some(response_body_str),
            ip: remote_ip,
            forwarded_for,
            session_id: None,
            duration,
        });

        return (
            StatusCode::NOT_FOUND,
            Json(json!({
                "error": "Endpoint not found",
                "method": method_str,
                "path": path
            })),
        )
            .into_response();
    }

    let (compiled, params) = endpoint_match.unwrap();
    let endpoint = &compiled.endpoint;
    let endpoint_id = endpoint.id.clone();

    // Build request context
    let request_context = RequestContext {
        method: method_str.clone(),
        path: path.clone(),
        params,
        query,
        headers: request_headers.clone(),
        body: body_json,
        body_raw: body_str.clone(),
        ip: remote_ip.clone(),
        forwarded_for: forwarded_for.clone(),
    };

    // Route to handler based on endpoint type
    let endpoint_type = &endpoint.endpoint_type;
    let config = &endpoint.config;

    let response = match endpoint_type {
        EndpointType::Mock => {
            if let EndpointConfig::Mock { response } = config {
                handle_mock(&state, &endpoint_id, response, &request_context).await
            } else {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({"error": "Invalid mock configuration"})),
                )
                    .into_response()
            }
        }
        EndpointType::Webhook => {
            if let EndpointConfig::Webhook { webhook } = config {
                handle_webhook(&state, webhook, &request_context).await
            } else {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({"error": "Invalid webhook configuration"})),
                )
                    .into_response()
            }
        }
        EndpointType::Proxy => {
            if let EndpointConfig::Proxy { proxy } = config {
                handle_proxy(&state, &endpoint_id, proxy, &request_context).await
            } else {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({"error": "Invalid proxy configuration"})),
                )
                    .into_response()
            }
        }
    };

    let duration = start.elapsed().as_millis() as u64;

    // Log request (if database is available)
    // Decompose response to capture the body for logging, then reconstruct it
    let (status_code, response_headers, response_body, response) =
        extract_response_info(response).await;

    let logged_request = LoggedRequest {
        project_id: state.project_id().unwrap_or("").to_string(),
        endpoint_id: Some(endpoint_id),
        method: method_str,
        path,
        query: request_context.query,
        headers: request_headers,
        body: if body_str.is_empty() {
            None
        } else {
            Some(body_str)
        },
        status_code,
        response_headers,
        response_body,
        ip: remote_ip,
        forwarded_for,
        session_id: None,
        duration,
    };

    state.log_request(logged_request);

    response
}

/// Request context passed to handlers
#[derive(Debug, Clone)]
pub struct RequestContext {
    pub method: String,
    pub path: String,
    pub params: HashMap<String, String>,
    pub query: HashMap<String, String>,
    pub headers: HashMap<String, String>,
    pub body: serde_json::Value,
    pub body_raw: String,
    /// Direct connection IP address (from the socket)
    pub ip: String,
    /// X-Forwarded-For header value (if present, for informational display)
    pub forwarded_for: Option<String>,
}

/// Extract status code, headers, and body from response for logging
/// Extract response info for logging by consuming and reconstructing the response.
/// Returns (status_code, headers, body_string, reconstructed_response).
async fn extract_response_info(
    response: Response,
) -> (u16, HashMap<String, String>, Option<String>, Response) {
    let status = response.status();
    let status_code = status.as_u16();
    let headers = response.headers().clone();

    // Extract headers as HashMap for logging
    let response_headers: HashMap<String, String> = headers
        .iter()
        .filter_map(|(k, v)| {
            v.to_str()
                .ok()
                .map(|val| (k.as_str().to_string(), val.to_string()))
        })
        .collect();

    // Consume the body to capture it for logging
    let body_bytes = axum::body::to_bytes(response.into_body(), 10 * 1024 * 1024)
        .await
        .unwrap_or_default();

    let response_body = if body_bytes.is_empty() {
        None
    } else {
        Some(String::from_utf8_lossy(&body_bytes).to_string())
    };

    // Reconstruct the response with the same status, headers, and body
    let mut builder = Response::builder().status(status);
    for (key, value) in headers.iter() {
        builder = builder.header(key, value);
    }
    let rebuilt_response = builder
        .body(axum::body::Body::from(body_bytes))
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response());

    (
        status_code,
        response_headers,
        response_body,
        rebuilt_response,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_request_context_default() {
        let ctx = RequestContext {
            method: "GET".to_string(),
            path: "/api/test".to_string(),
            params: HashMap::new(),
            query: HashMap::new(),
            headers: HashMap::new(),
            body: serde_json::Value::Null,
            body_raw: String::new(),
            ip: "127.0.0.1".to_string(),
            forwarded_for: None,
        };

        assert_eq!(ctx.method, "GET");
        assert_eq!(ctx.path, "/api/test");
    }

    #[test]
    fn test_request_context_with_forwarded_for() {
        let ctx = RequestContext {
            method: "POST".to_string(),
            path: "/api/users".to_string(),
            params: HashMap::new(),
            query: HashMap::new(),
            headers: HashMap::new(),
            body: serde_json::Value::Null,
            body_raw: String::new(),
            ip: "192.168.1.1".to_string(),
            forwarded_for: Some("10.0.0.1, 172.16.0.1".to_string()),
        };

        assert_eq!(ctx.ip, "192.168.1.1");
        assert_eq!(ctx.forwarded_for, Some("10.0.0.1, 172.16.0.1".to_string()));
    }
}
