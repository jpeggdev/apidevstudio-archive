use apidevstudio_core::models::{
    Endpoint, EndpointConfig, EndpointType, HttpMethod, LoggedRequest, NewEndpoint, Request,
    ResponseConfig, ResponseType, ResponseVariation, UpdateEndpointData,
};
use apidevstudio_core::{validate_uuid, Database, LocalDatabase};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use tauri::State;
use uuid::Uuid;

// NOTE: Recordings are stored in local.db (LocalDatabase) rather than project.db (Database)
// because they contain sensitive data like auth headers, cookies, and tokens.
// See docs/security/security-decisions.md HIGH-09 for details.

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GenerateMockRequest {
    pub proxy_endpoint_id: String,
    pub mock_name: String,
    pub mock_path: String,
    pub mock_method: HttpMethod,
    pub disable_proxy_after: Option<bool>,
}

#[tauri::command]
pub async fn log_recording(
    local_db: State<'_, LocalDatabase>,
    recording: LoggedRequest,
) -> Result<String, String> {
    // Validate endpoint_id if present
    if let Some(ref endpoint_id) = recording.endpoint_id {
        validate_uuid(endpoint_id)?;
    }
    local_db.log_recording(recording).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_recordings(
    local_db: State<'_, LocalDatabase>,
    endpoint_id: String,
) -> Result<Vec<Request>, String> {
    validate_uuid(&endpoint_id)?;
    local_db
        .get_recordings(&endpoint_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_recordings_count(
    local_db: State<'_, LocalDatabase>,
    endpoint_id: String,
) -> Result<usize, String> {
    validate_uuid(&endpoint_id)?;
    local_db
        .get_recordings_count(&endpoint_id)
        .map_err(|e| e.to_string())
}

/// Batch version of get_recordings_count - gets counts for multiple endpoints in one query
/// Performance optimization 2026-01-29: Eliminates N+1 query pattern (50 queries → 1 query)
#[tauri::command]
pub async fn get_recordings_count_batch(
    local_db: State<'_, LocalDatabase>,
    endpoint_ids: Vec<String>,
) -> Result<HashMap<String, usize>, String> {
    // Validate all UUIDs
    for id in &endpoint_ids {
        validate_uuid(id)?;
    }
    local_db
        .get_recordings_count_batch(endpoint_ids)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_recording(
    local_db: State<'_, LocalDatabase>,
    id: String,
) -> Result<(), String> {
    validate_uuid(&id)?;
    local_db.delete_recording(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_recordings(
    local_db: State<'_, LocalDatabase>,
    endpoint_id: String,
) -> Result<(), String> {
    validate_uuid(&endpoint_id)?;
    local_db
        .delete_recordings(&endpoint_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn generate_mock_from_recordings(
    db: State<'_, Database>,
    local_db: State<'_, LocalDatabase>,
    server_manager: State<'_, crate::ServerManager>,
    request: GenerateMockRequest,
) -> Result<Endpoint, String> {
    validate_uuid(&request.proxy_endpoint_id)?;

    // Check Pro license - Recording to Mock is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Recording to Mock is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // 1. Find the proxy endpoint to get project_id
    let proxy_endpoint = db
        .get_endpoint(&request.proxy_endpoint_id)
        .map_err(|e| format!("Proxy endpoint not found: {}", e))?;

    // 2. Get all recordings for this endpoint (from local.db - contains sensitive data)
    let recordings = local_db
        .get_recordings(&request.proxy_endpoint_id)
        .map_err(|e| format!("Failed to get recordings: {}", e))?;

    if recordings.is_empty() {
        return Err("No recordings found for this endpoint".to_string());
    }

    // 3. Group recordings by status code
    let mut grouped: HashMap<u16, Vec<&Request>> = HashMap::new();
    for recording in &recordings {
        grouped
            .entry(recording.status_code)
            .or_insert_with(Vec::new)
            .push(recording);
    }

    // 4. Create variations
    let mut variations = Vec::new();

    for (_status_code, recordings_group) in grouped {
        let count = recordings_group.len();
        // Use u16 for calculation to avoid overflow for counts > 100
        let weight_per_item: u8 = if count > 0 {
            (100u16 / count as u16).min(100) as u8
        } else {
            100
        };
        let remainder: u8 =
            100u8.saturating_sub(weight_per_item.saturating_mul(count.min(255) as u8));

        for (idx, recording) in recordings_group.iter().enumerate() {
            let mut weight = weight_per_item;
            // Add remainder to last item to ensure total = 100
            if idx == count - 1 {
                weight += remainder;
            }

            variations.push(ResponseVariation {
                id: Uuid::new_v4().to_string(),
                status_code: recording.status_code,
                headers: recording.response_headers.clone(),
                body: recording.response_body.clone().unwrap_or_default(),
                weight: Some(weight),
                delay: None,
                condition: None,
                callbacks: None,
            });
        }
    }

    // 5. Create default response config (use first 200-level response if available)
    let default_recording = recordings
        .iter()
        .find(|r| r.status_code >= 200 && r.status_code < 300)
        .or_else(|| recordings.first())
        .ok_or("No recordings available for default response".to_string())?;

    let response_config = ResponseConfig {
        response_type: ResponseType::Random,
        status_code: default_recording.status_code,
        headers: default_recording.response_headers.clone(),
        body: default_recording.response_body.clone().unwrap_or_default(),
        delay: None,
        variations: Some(variations),
        strict_templates: true,
        callbacks: None,
    };

    // 6. Create new mock endpoint in database
    let new_endpoint = NewEndpoint {
        project_id: proxy_endpoint.project_id.clone(),
        endpoint_type: EndpointType::Mock,
        name: request.mock_name,
        path: request.mock_path,
        method: request.mock_method,
        config: EndpointConfig::Mock {
            response: response_config,
        },
        operation_id: None,
    };

    let mock_endpoint = db
        .create_endpoint(new_endpoint)
        .map_err(|e| format!("Failed to create mock endpoint: {}", e))?;

    // 7. Optionally disable proxy endpoint
    if request.disable_proxy_after.unwrap_or(false) {
        db.update_endpoint(
            &request.proxy_endpoint_id,
            UpdateEndpointData {
                enabled: Some(false),
                ..Default::default()
            },
        )
        .map_err(|e| format!("Failed to disable proxy endpoint: {}", e))?;
    }

    let _ = server_manager.reload_endpoints(&proxy_endpoint.project_id);

    Ok(mock_endpoint)
}

#[tauri::command]
pub async fn get_recording_sessions(
    local_db: State<'_, LocalDatabase>,
    project_id: String,
) -> Result<Vec<apidevstudio_core::models::RecordingSession>, String> {
    validate_uuid(&project_id)?;
    local_db
        .get_recording_sessions(&project_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_session_recordings(
    local_db: State<'_, LocalDatabase>,
    session_id: String,
) -> Result<Vec<Request>, String> {
    validate_uuid(&session_id)?;
    local_db
        .get_session_recordings(&session_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn replay_session(
    local_db: State<'_, LocalDatabase>,
    config: apidevstudio_core::models::ReplayConfig,
) -> Result<apidevstudio_core::models::ReplayResult, String> {
    use apidevstudio_core::models::{ReplayResult, ReplayStepResult};
    use apidevstudio_core::validate_url_not_private;

    validate_uuid(&config.session_id)?;

    // Validate target URL (SSRF protection)
    let validated_url = validate_url_not_private(&config.target_url)
        .map_err(|e| format!("Invalid target URL: {}", e))?;

    // Load session recordings
    let recordings = local_db
        .get_session_recordings(&config.session_id)
        .map_err(|e| e.to_string())?;

    if recordings.is_empty() {
        return Err("No recordings found for this session".to_string());
    }

    let total = recordings.len();
    let mut results = Vec::new();
    let mut completed = 0usize;
    let mut failed = 0usize;

    // Build HTTP client with DNS pinning to prevent TOCTOU rebinding
    let mut client_builder = reqwest::Client::builder()
        .danger_accept_invalid_certs(false)
        .timeout(std::time::Duration::from_secs(30));

    for addr in &validated_url.validated_addrs {
        client_builder = client_builder.resolve(&validated_url.host, *addr);
    }

    let client = client_builder
        .build()
        .map_err(|e| format!("Failed to create HTTP client: {}", e))?;

    let mut prev_timestamp: Option<chrono::DateTime<chrono::Utc>> = None;

    for recording in &recordings {
        // Calculate delay between requests
        if let Some(prev_ts) = prev_timestamp {
            if let Ok(current_ts) = chrono::DateTime::parse_from_rfc3339(&recording.timestamp) {
                let diff = current_ts.signed_duration_since(prev_ts);
                let delay_ms = (diff.num_milliseconds() as f64 / config.speed.max(0.1)) as u64;
                if delay_ms > 0 && delay_ms < 30000 {
                    tokio::time::sleep(std::time::Duration::from_millis(delay_ms)).await;
                }
            }
        }

        if let Ok(ts) = chrono::DateTime::parse_from_rfc3339(&recording.timestamp) {
            prev_timestamp = Some(ts.with_timezone(&chrono::Utc));
        }

        // Build request URL: target_url + recording path
        let url = format!(
            "{}{}",
            config.target_url.trim_end_matches('/'),
            &recording.path
        );

        // Re-validate the full URL (path could alter semantics)
        let full_validated = match validate_url_not_private(&url) {
            Ok(v) => v,
            Err(e) => {
                failed += 1;
                results.push(ReplayStepResult {
                    recording_id: recording.id.clone(),
                    method: recording.method.clone(),
                    path: recording.path.clone(),
                    expected_status: recording.status_code,
                    actual_status: None,
                    success: false,
                    error: Some(format!("URL validation failed: {}", e)),
                    duration_ms: 0,
                });
                continue;
            }
        };

        // Build request
        let method = reqwest::Method::from_bytes(recording.method.as_bytes())
            .unwrap_or(reqwest::Method::GET);

        let mut req = client.request(method, &full_validated.url);

        // Add recording headers (skip host - will be set by reqwest)
        for (key, value) in &recording.headers {
            if key.to_lowercase() != "host" {
                req = req.header(key, value);
            }
        }

        // Override with config headers
        for (key, value) in &config.headers {
            req = req.header(key, value);
        }

        // Add body if present
        if let Some(ref body) = recording.body {
            req = req.body(body.clone());
        }

        // Send request and measure duration
        let start = std::time::Instant::now();
        match req.send().await {
            Ok(response) => {
                let duration_ms = start.elapsed().as_millis() as u64;
                let actual_status = response.status().as_u16();
                let success = actual_status == recording.status_code;

                if success {
                    completed += 1;
                } else {
                    failed += 1;
                }

                results.push(ReplayStepResult {
                    recording_id: recording.id.clone(),
                    method: recording.method.clone(),
                    path: recording.path.clone(),
                    expected_status: recording.status_code,
                    actual_status: Some(actual_status),
                    success,
                    error: None,
                    duration_ms,
                });
            }
            Err(e) => {
                let duration_ms = start.elapsed().as_millis() as u64;
                failed += 1;
                results.push(ReplayStepResult {
                    recording_id: recording.id.clone(),
                    method: recording.method.clone(),
                    path: recording.path.clone(),
                    expected_status: recording.status_code,
                    actual_status: None,
                    success: false,
                    error: Some(e.to_string()),
                    duration_ms,
                });
            }
        }
    }

    Ok(ReplayResult {
        total,
        completed,
        failed,
        results,
    })
}
