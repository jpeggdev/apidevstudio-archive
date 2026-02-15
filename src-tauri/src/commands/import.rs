// src-tauri/src/commands/import.rs
use apidevstudio_core::import::{
    convert_postman_to_spec, convert_to_endpoints, import_project as core_import,
    parse_curl as core_parse_curl, parse_openapi_content, parse_postman_collection,
    parse_postman_for_preview as core_parse_postman_preview,
    preview_project_archive as core_preview, ParsedCurl, ParsedSpec, PostmanPreview,
};
use apidevstudio_core::models::{
    EndpointConfig, EndpointType, HttpMethod, NewEndpoint, ResponseConfig, ResponseType,
};
use apidevstudio_core::{validate_uuid, Database, LocalDatabase};
use apidevstudio_core::{ArchivePreview, ConflictResolution, ProjectImportOptions};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use tauri::State;

#[derive(Debug, Serialize, Deserialize)]
pub struct ImportConfig {
    pub project_id: String,
    pub file_path: String,
    pub selected_items: Vec<SelectedItem>,
    pub overwrite: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SelectedItem {
    pub path: String,
    pub method: Option<String>,
    pub status_code: Option<u16>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ImportSummary {
    pub success: bool,
    pub imported: usize,
    pub skipped: usize,
    pub errors: Vec<ImportError>,
    pub details: ImportDetails,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ImportDetails {
    pub imported: Vec<String>,
    pub skipped: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ImportError {
    pub path: String,
    pub method: String,
    pub error: String,
}

#[tauri::command]
pub async fn import_openapi_spec(
    config: ImportConfig,
    db: State<'_, Database>,
    server_manager: State<'_, crate::ServerManager>,
) -> Result<ImportSummary, String> {
    use crate::utils::validate_file_path;

    validate_uuid(&config.project_id)?;

    // Validate file path to prevent path traversal attacks
    validate_file_path(&config.file_path)?;

    // Check Pro license - import is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Import is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Step 1: Read and validate OpenAPI spec
    let file_content = std::fs::read_to_string(&config.file_path)
        .map_err(|_| "Failed to read file".to_string())?;

    let spec = parse_openapi_content(&file_content)?;

    // Step 2: Convert to endpoints
    let all_endpoints = convert_to_endpoints(&spec, &config.project_id)?;

    // Step 3: Filter based on selected items (empty = all)
    let filtered_endpoints = filter_endpoints(all_endpoints, &config.selected_items);

    // Step 4: Import endpoints
    let mut imported = Vec::new();
    let mut skipped = Vec::new();

    for new_ep in filtered_endpoints {
        let method_str = format!("{:?}", new_ep.method);
        let endpoint_desc = format!("{} {}", method_str, new_ep.path);

        if config.overwrite {
            // Delete ALL existing endpoints with this path+method (cleans up duplicates too)
            let _ = db.delete_endpoints_by_method_path(
                &config.project_id,
                &new_ep.method,
                &new_ep.path,
            );
            // Create fresh endpoint
            db.create_endpoint(new_ep)
                .map_err(|e| format!("Failed to create endpoint: {}", e))?;
            imported.push(endpoint_desc);
        } else {
            // Check if endpoint already exists (fresh DB query per endpoint)
            let existing = db
                .find_endpoint_by_method_path(&config.project_id, &new_ep.method, &new_ep.path)
                .map_err(|e| format!("Failed to check existing endpoint: {}", e))?;

            if existing.is_some() {
                skipped.push(format!("{} (already exists)", endpoint_desc));
            } else {
                db.create_endpoint(new_ep)
                    .map_err(|e| format!("Failed to create endpoint: {}", e))?;
                imported.push(endpoint_desc);
            }
        }
    }

    if !imported.is_empty() {
        let _ = server_manager.reload_endpoints(&config.project_id);
    }

    Ok(ImportSummary {
        success: true,
        imported: imported.len(),
        skipped: skipped.len(),
        errors: Vec::new(),
        details: ImportDetails { imported, skipped },
    })
}

fn filter_endpoints(
    endpoints: Vec<NewEndpoint>,
    selected_items: &[SelectedItem],
) -> Vec<NewEndpoint> {
    if selected_items.is_empty() {
        // No filter, import all
        return endpoints;
    }

    endpoints
        .into_iter()
        .filter(|ep| {
            let method_str = format!("{:?}", ep.method);

            selected_items.iter().any(|item| {
                // Match path
                if item.path != ep.path {
                    return false;
                }

                // Match method if specified
                if let Some(ref method) = item.method {
                    if method.to_uppercase() != method_str {
                        return false;
                    }
                }

                true
            })
        })
        .collect()
}

#[tauri::command]
pub async fn parse_openapi_for_preview(file_path: String) -> Result<ParsedSpec, String> {
    use crate::utils::validate_file_path;

    // Validate file path to prevent path traversal attacks
    validate_file_path(&file_path)?;

    let file_content =
        std::fs::read_to_string(&file_path).map_err(|_| "Failed to read file".to_string())?;

    parse_openapi_content(&file_content)
}

#[tauri::command]
pub async fn parse_postman_for_preview(file_path: String) -> Result<PostmanPreview, String> {
    use crate::utils::validate_file_path;

    // Validate file path to prevent path traversal attacks
    validate_file_path(&file_path)?;

    let file_content =
        std::fs::read_to_string(&file_path).map_err(|_| "Failed to read file".to_string())?;

    core_parse_postman_preview(&file_content)
}

#[tauri::command]
pub async fn import_postman_collection(
    config: ImportConfig,
    db: State<'_, Database>,
    server_manager: State<'_, crate::ServerManager>,
) -> Result<ImportSummary, String> {
    use crate::utils::validate_file_path;

    validate_uuid(&config.project_id)?;

    // Validate file path to prevent path traversal attacks
    validate_file_path(&config.file_path)?;

    // Check Pro license - import is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Import is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Step 1: Read and parse Postman collection
    let file_content = std::fs::read_to_string(&config.file_path)
        .map_err(|_| "Failed to read file".to_string())?;

    let collection = parse_postman_collection(&file_content)?;

    // Step 2: Convert to our ParsedSpec format
    let conversion = convert_postman_to_spec(&collection);

    // Log any conversion warnings
    for warning in &conversion.warnings {
        eprintln!("Postman import warning: {}", warning);
    }

    // Step 3: Convert to endpoints
    let all_endpoints = convert_to_endpoints(&conversion.spec, &config.project_id)?;

    // Step 4: Filter based on selected items (empty = all)
    let filtered_endpoints = filter_endpoints(all_endpoints, &config.selected_items);

    // Step 5: Import endpoints
    let mut imported = Vec::new();
    let mut skipped = Vec::new();

    for new_ep in filtered_endpoints {
        let method_str = format!("{:?}", new_ep.method);
        let endpoint_desc = format!("{} {}", method_str, new_ep.path);

        if config.overwrite {
            // Delete ALL existing endpoints with this path+method (cleans up duplicates too)
            let _ = db.delete_endpoints_by_method_path(
                &config.project_id,
                &new_ep.method,
                &new_ep.path,
            );
            // Create fresh endpoint
            db.create_endpoint(new_ep)
                .map_err(|e| format!("Failed to create endpoint: {}", e))?;
            imported.push(endpoint_desc);
        } else {
            // Check if endpoint already exists (fresh DB query per endpoint)
            let existing = db
                .find_endpoint_by_method_path(&config.project_id, &new_ep.method, &new_ep.path)
                .map_err(|e| format!("Failed to check existing endpoint: {}", e))?;

            if existing.is_some() {
                skipped.push(format!("{} (already exists)", endpoint_desc));
            } else {
                db.create_endpoint(new_ep)
                    .map_err(|e| format!("Failed to create endpoint: {}", e))?;
                imported.push(endpoint_desc);
            }
        }
    }

    if !imported.is_empty() {
        let _ = server_manager.reload_endpoints(&config.project_id);
    }

    Ok(ImportSummary {
        success: true,
        imported: imported.len(),
        skipped: skipped.len(),
        errors: Vec::new(),
        details: ImportDetails { imported, skipped },
    })
}

// ============================================================================
// Project Archive Import
// ============================================================================

/// Preview data for project archive (to frontend)
#[derive(Debug, Clone, Serialize)]
#[allow(non_snake_case)]
pub struct ProjectArchivePreviewDto {
    pub version: String,
    pub appVersion: String,
    pub exportedAt: String,
    pub projectName: String,
    pub includesRequests: bool,
    pub includesRecordings: bool,
    pub endpointCount: usize,
    pub recordingCount: usize,
    pub nameConflict: bool,
    pub existingProjectId: Option<String>,
}

impl From<ArchivePreview> for ProjectArchivePreviewDto {
    fn from(p: ArchivePreview) -> Self {
        Self {
            version: p.manifest.version,
            appVersion: p.manifest.app_version,
            exportedAt: p.manifest.exported_at,
            projectName: p.manifest.project_name,
            includesRequests: p.manifest.includes_requests,
            includesRecordings: p.manifest.includes_recordings,
            endpointCount: p.manifest.endpoint_count,
            recordingCount: p.manifest.recording_count,
            nameConflict: p.name_conflict,
            existingProjectId: p.existing_project_id,
        }
    }
}

/// Preview a project archive file
#[tauri::command]
pub async fn preview_project_archive(
    file_path: String,
    db: State<'_, Database>,
) -> Result<ProjectArchivePreviewDto, String> {
    use crate::utils::validate_file_path;

    // Validate file path to prevent path traversal attacks
    validate_file_path(&file_path)?;

    let data = fs::read(&file_path).map_err(|_| "Failed to read file".to_string())?;

    let preview = core_preview(&db, &data).map_err(|e| e.to_string())?;

    Ok(preview.into())
}

/// Config for project import (from frontend)
#[derive(Debug, Clone, Deserialize)]
#[allow(non_snake_case)]
pub struct ProjectImportConfig {
    pub filePath: String,
    pub conflictResolution: String, // "create_new" | "replace_existing"
    pub existingProjectId: Option<String>,
}

/// Result of project import
#[derive(Debug, Clone, Serialize)]
#[allow(non_snake_case)]
pub struct ProjectImportResultDto {
    pub success: bool,
    pub projectId: String,
    pub projectName: String,
    pub endpointCount: usize,
    pub recordingCount: usize,
    pub requestCount: usize,
    pub warnings: Vec<String>,
}

/// Import a project archive file
#[tauri::command]
pub async fn import_project_archive(
    config: ProjectImportConfig,
    db: State<'_, Database>,
    local_db: State<'_, LocalDatabase>,
) -> Result<ProjectImportResultDto, String> {
    use crate::utils::validate_file_path;

    // Validate file path to prevent path traversal attacks
    validate_file_path(&config.filePath)?;

    // Check Pro license - import is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Import is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    let data = fs::read(&config.filePath).map_err(|_| "Failed to read file".to_string())?;

    let conflict_resolution = match config.conflictResolution.as_str() {
        "replace_existing" => {
            let project_id = config
                .existingProjectId
                .ok_or("existingProjectId required for replace_existing")?;
            ConflictResolution::ReplaceExisting { project_id }
        }
        _ => ConflictResolution::CreateNew,
    };

    let options = ProjectImportOptions {
        conflict_resolution,
    };

    let result = core_import(&db, &local_db, &data, options).map_err(|e| e.to_string())?;

    Ok(ProjectImportResultDto {
        success: true,
        projectId: result.project_id,
        projectName: result.project_name,
        endpointCount: result.endpoint_count,
        recordingCount: result.recording_count,
        requestCount: result.request_count,
        warnings: result.warnings,
    })
}

// ============================================================================
// JSON Endpoint Import
// ============================================================================

/// File format for JSON endpoint export/import
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JsonEndpointFile {
    pub format: String,
    pub version: String,
    pub exported_at: String,
    pub project_name: String,
    pub endpoints: Vec<JsonEndpointEntry>,
}

/// Single endpoint entry in a JSON export file
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JsonEndpointEntry {
    #[serde(rename = "type")]
    pub endpoint_type: EndpointType,
    pub name: String,
    pub path: String,
    pub method: HttpMethod,
    pub enabled: bool,
    pub config: EndpointConfig,
    pub operation_id: Option<String>,
    pub folder_path: Option<String>,
}

/// Preview of a JSON endpoint file (returned to frontend)
#[derive(Debug, Clone, Serialize)]
#[allow(non_snake_case)]
pub struct JsonEndpointPreview {
    pub endpointCount: usize,
    pub projectName: String,
    pub exportedAt: String,
    pub endpoints: Vec<JsonEndpointPreviewItem>,
}

/// Single endpoint in the preview list
#[derive(Debug, Clone, Serialize)]
pub struct JsonEndpointPreviewItem {
    pub name: String,
    pub method: String,
    pub path: String,
    #[serde(rename = "type")]
    pub endpoint_type: String,
}

/// Config for JSON endpoint import (from frontend)
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JsonImportConfig {
    pub project_id: String,
    pub file_path: String,
    pub overwrite: bool,
}

fn parse_json_endpoint_file(content: &str) -> Result<JsonEndpointFile, String> {
    let file: JsonEndpointFile =
        serde_json::from_str(content).map_err(|e| format!("Invalid JSON: {}", e))?;

    if file.format != "apidevstudio-endpoints" {
        return Err(format!(
            "Unsupported format: '{}'. Expected 'apidevstudio-endpoints'.",
            file.format
        ));
    }

    if file.endpoints.is_empty() {
        return Err("File contains no endpoints.".to_string());
    }

    Ok(file)
}

/// Parse a JSON endpoint file and return a preview (no side effects)
#[tauri::command]
pub async fn parse_json_endpoints_for_preview(
    file_path: String,
) -> Result<JsonEndpointPreview, String> {
    use crate::utils::validate_file_path;

    validate_file_path(&file_path)?;

    let content =
        std::fs::read_to_string(&file_path).map_err(|_| "Failed to read file".to_string())?;

    let file = parse_json_endpoint_file(&content)?;

    let preview_items: Vec<JsonEndpointPreviewItem> = file
        .endpoints
        .iter()
        .map(|ep| JsonEndpointPreviewItem {
            name: ep.name.clone(),
            method: format!("{:?}", ep.method),
            path: ep.path.clone(),
            endpoint_type: match ep.endpoint_type {
                EndpointType::Mock => "mock".to_string(),
                EndpointType::Proxy => "proxy".to_string(),
                EndpointType::Webhook => "webhook".to_string(),
            },
        })
        .collect();

    Ok(JsonEndpointPreview {
        endpointCount: file.endpoints.len(),
        projectName: file.project_name,
        exportedAt: file.exported_at,
        endpoints: preview_items,
    })
}

/// Import endpoints from a JSON endpoint file
#[tauri::command]
pub async fn import_json_endpoints(
    config: JsonImportConfig,
    db: State<'_, Database>,
    server_manager: State<'_, crate::ServerManager>,
) -> Result<ImportSummary, String> {
    use crate::utils::validate_file_path;

    validate_uuid(&config.project_id)?;
    validate_file_path(&config.file_path)?;

    // Check Pro license
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Import is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    let content =
        std::fs::read_to_string(&config.file_path).map_err(|_| "Failed to read file".to_string())?;

    let file = parse_json_endpoint_file(&content)?;

    let mut imported = Vec::new();
    let mut skipped = Vec::new();

    for entry in file.endpoints {
        let method_str = format!("{:?}", entry.method);
        let endpoint_desc = format!("{} {}", method_str, entry.path);

        let new_ep = NewEndpoint {
            project_id: config.project_id.clone(),
            endpoint_type: entry.endpoint_type,
            name: entry.name,
            path: entry.path,
            method: entry.method,
            config: entry.config,
            operation_id: entry.operation_id,
        };

        if config.overwrite {
            let _ = db.delete_endpoints_by_method_path(
                &config.project_id,
                &new_ep.method,
                &new_ep.path,
            );
            db.create_endpoint(new_ep)
                .map_err(|e| format!("Failed to create endpoint: {}", e))?;
            imported.push(endpoint_desc);
        } else {
            let existing = db
                .find_endpoint_by_method_path(&config.project_id, &new_ep.method, &new_ep.path)
                .map_err(|e| format!("Failed to check existing endpoint: {}", e))?;

            if existing.is_some() {
                skipped.push(format!("{} (already exists)", endpoint_desc));
            } else {
                db.create_endpoint(new_ep)
                    .map_err(|e| format!("Failed to create endpoint: {}", e))?;
                imported.push(endpoint_desc);
            }
        }
    }

    if !imported.is_empty() {
        let _ = server_manager.reload_endpoints(&config.project_id);
    }

    Ok(ImportSummary {
        success: true,
        imported: imported.len(),
        skipped: skipped.len(),
        errors: Vec::new(),
        details: ImportDetails { imported, skipped },
    })
}

// ============================================================================
// cURL Import
// ============================================================================

/// Options for importing from cURL
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CurlImportOptions {
    pub project_id: String,
    pub endpoint_name: String,
    pub endpoint_type: String, // "mock" or "proxy"
    pub include_auth_headers: bool,
}

/// Parse a cURL command and return its components (no side effects)
#[tauri::command]
pub async fn parse_curl_command(input: String) -> Result<ParsedCurl, String> {
    core_parse_curl(&input).map_err(|e| e.to_string())
}

/// Parse a cURL command and create an endpoint from it
#[tauri::command]
pub async fn import_from_curl(
    curl_input: String,
    options: CurlImportOptions,
    db: State<'_, Database>,
    server_manager: State<'_, crate::ServerManager>,
) -> Result<apidevstudio_core::models::Endpoint, String> {
    validate_uuid(&options.project_id)?;

    // Check Pro license - import is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Import is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Parse cURL command
    let parsed = core_parse_curl(&curl_input).map_err(|e| e.to_string())?;

    // Build headers, optionally excluding auth headers
    let mut headers: HashMap<String, String> = HashMap::new();
    for (key, value) in &parsed.headers {
        // Skip auth headers if not included
        if !options.include_auth_headers {
            let key_lower = key.to_lowercase();
            if key_lower == "authorization" || key_lower == "cookie" {
                continue;
            }
        }
        headers.insert(key.clone(), value.clone());
    }

    // Parse HTTP method
    let method = match parsed.method.to_uppercase().as_str() {
        "GET" => HttpMethod::GET,
        "POST" => HttpMethod::POST,
        "PUT" => HttpMethod::PUT,
        "PATCH" => HttpMethod::PATCH,
        "DELETE" => HttpMethod::DELETE,
        "HEAD" => HttpMethod::HEAD,
        "OPTIONS" => HttpMethod::OPTIONS,
        _ => HttpMethod::GET,
    };

    // Build endpoint config based on type
    let config = if options.endpoint_type == "proxy" {
        // Create proxy endpoint pointing to original URL
        use apidevstudio_core::models::{MockSelection, ProxyConfig, ProxyMode};
        EndpointConfig::Proxy {
            proxy: ProxyConfig {
                target_url: parsed.url.clone(),
                change_origin: true,
                preserve_host_header: false,
                follow_redirects: true,
                max_redirects: 10,
                timeout: 30000,
                record_responses: false,
                auth: None,
                mode: ProxyMode::Live,
                mock_selection: MockSelection::MostRecent,
                mock_match: None,
                path_rewrite: None,
            },
        }
    } else {
        // Create mock endpoint with sample response
        let response_body = if let Some(body) = &parsed.body {
            // If there's a request body, use it as a template for response
            body.clone()
        } else {
            // Default empty JSON response
            "{}".to_string()
        };

        EndpointConfig::Mock {
            response: ResponseConfig {
                response_type: ResponseType::Static,
                status_code: 200,
                headers,
                body: response_body,
                delay: None,
                variations: None,
                strict_templates: true,
                callbacks: None,
            },
        }
    };

    // Create the endpoint
    let new_endpoint = NewEndpoint {
        project_id: options.project_id.clone(),
        endpoint_type: if options.endpoint_type == "proxy" {
            EndpointType::Proxy
        } else {
            EndpointType::Mock
        },
        name: options.endpoint_name,
        path: parsed.path,
        method,
        config,
        operation_id: None,
    };

    // Save to database
    let endpoint = db
        .create_endpoint(new_endpoint)
        .map_err(|e| format!("Failed to create endpoint: {}", e))?;

    let _ = server_manager.reload_endpoints(&options.project_id);

    Ok(endpoint)
}

#[cfg(test)]
mod tests {
    use super::*;
    use apidevstudio_core::models::{
        EndpointConfig, EndpointType, HttpMethod, ResponseConfig, ResponseType,
    };

    fn create_test_endpoint(path: &str, method: HttpMethod) -> NewEndpoint {
        NewEndpoint {
            project_id: "test-project".to_string(),
            endpoint_type: EndpointType::Mock,
            name: format!("Test {}", path),
            path: path.to_string(),
            method,
            config: EndpointConfig::Mock {
                response: ResponseConfig {
                    response_type: ResponseType::Static,
                    status_code: 200,
                    headers: HashMap::new(),
                    body: "{}".to_string(),
                    delay: None,
                    variations: None,
                    strict_templates: true,
                    callbacks: None,
                },
            },
            operation_id: None,
        }
    }

    #[test]
    fn test_filter_endpoints_empty_selection() {
        let endpoints = vec![
            create_test_endpoint("/users", HttpMethod::GET),
            create_test_endpoint("/users", HttpMethod::POST),
        ];

        let result = filter_endpoints(endpoints, &[]);

        assert_eq!(result.len(), 2);
    }

    #[test]
    fn test_filter_endpoints_by_path() {
        let endpoints = vec![
            create_test_endpoint("/users", HttpMethod::GET),
            create_test_endpoint("/products", HttpMethod::GET),
        ];

        let selected = vec![SelectedItem {
            path: "/users".to_string(),
            method: None,
            status_code: None,
        }];

        let result = filter_endpoints(endpoints, &selected);

        assert_eq!(result.len(), 1);
        assert_eq!(result[0].path, "/users");
    }

    #[test]
    fn test_filter_endpoints_by_path_and_method() {
        let endpoints = vec![
            create_test_endpoint("/users", HttpMethod::GET),
            create_test_endpoint("/users", HttpMethod::POST),
            create_test_endpoint("/users", HttpMethod::DELETE),
        ];

        let selected = vec![
            SelectedItem {
                path: "/users".to_string(),
                method: Some("GET".to_string()),
                status_code: None,
            },
            SelectedItem {
                path: "/users".to_string(),
                method: Some("POST".to_string()),
                status_code: None,
            },
        ];

        let result = filter_endpoints(endpoints, &selected);

        assert_eq!(result.len(), 2);
    }

    #[test]
    fn test_filter_endpoints_method_case_insensitive() {
        let endpoints = vec![create_test_endpoint("/users", HttpMethod::GET)];

        let selected = vec![SelectedItem {
            path: "/users".to_string(),
            method: Some("get".to_string()),
            status_code: None,
        }];

        let result = filter_endpoints(endpoints, &selected);

        assert_eq!(result.len(), 1);
    }

    #[test]
    fn test_filter_endpoints_no_match() {
        let endpoints = vec![create_test_endpoint("/users", HttpMethod::GET)];

        let selected = vec![SelectedItem {
            path: "/products".to_string(),
            method: None,
            status_code: None,
        }];

        let result = filter_endpoints(endpoints, &selected);

        assert!(result.is_empty());
    }

    #[test]
    fn test_parse_json_endpoint_file_valid() {
        let json = r#"{
            "format": "apidevstudio-endpoints",
            "version": "1.0",
            "exported_at": "2026-02-12T00:00:00Z",
            "project_name": "Test API",
            "endpoints": [{
                "type": "mock",
                "name": "Get Users",
                "path": "/users",
                "method": "GET",
                "enabled": true,
                "config": {
                    "type": "mock",
                    "response": {
                        "type": "static",
                        "status_code": 200,
                        "headers": {},
                        "body": "[]",
                        "strict_templates": true
                    }
                },
                "operation_id": null,
                "folder_path": ""
            }]
        }"#;

        let result = parse_json_endpoint_file(json);
        assert!(result.is_ok());
        let file = result.unwrap();
        assert_eq!(file.project_name, "Test API");
        assert_eq!(file.endpoints.len(), 1);
        assert_eq!(file.endpoints[0].path, "/users");
    }

    #[test]
    fn test_parse_json_endpoint_file_wrong_format() {
        let json = r#"{
            "format": "wrong-format",
            "version": "1.0",
            "exported_at": "2026-02-12T00:00:00Z",
            "project_name": "Test",
            "endpoints": [{"type":"mock","name":"x","path":"/x","method":"GET","enabled":true,"config":{"type":"mock","response":{"type":"static","status_code":200,"headers":{},"body":"{}","strict_templates":true}},"operation_id":null,"folder_path":""}]
        }"#;

        let result = parse_json_endpoint_file(json);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("Unsupported format"));
    }

    #[test]
    fn test_parse_json_endpoint_file_empty_endpoints() {
        let json = r#"{
            "format": "apidevstudio-endpoints",
            "version": "1.0",
            "exported_at": "2026-02-12T00:00:00Z",
            "project_name": "Test",
            "endpoints": []
        }"#;

        let result = parse_json_endpoint_file(json);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("no endpoints"));
    }

    #[test]
    fn test_parse_json_endpoint_file_invalid_json() {
        let result = parse_json_endpoint_file("not valid json");
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("Invalid JSON"));
    }

    #[test]
    fn test_parse_json_endpoint_file_all_types() {
        let json = r#"{
            "format": "apidevstudio-endpoints",
            "version": "1.0",
            "exported_at": "2026-02-12T00:00:00Z",
            "project_name": "Multi-type API",
            "endpoints": [
                {
                    "type": "mock",
                    "name": "Mock Endpoint",
                    "path": "/mock",
                    "method": "GET",
                    "enabled": true,
                    "config": {"type":"mock","response":{"type":"static","status_code":200,"headers":{},"body":"{}","strict_templates":true}},
                    "operation_id": null,
                    "folder_path": ""
                },
                {
                    "type": "proxy",
                    "name": "Proxy Endpoint",
                    "path": "/proxy",
                    "method": "POST",
                    "enabled": true,
                    "config": {"type":"proxy","proxy":{"target_url":"http://localhost:3000","change_origin":true,"preserve_host_header":false,"follow_redirects":true,"max_redirects":10,"timeout":30000,"record_responses":false,"mode":"live","mock_selection":"most_recent"}},
                    "operation_id": null,
                    "folder_path": ""
                },
                {
                    "type": "webhook",
                    "name": "Webhook Endpoint",
                    "path": "/webhook",
                    "method": "POST",
                    "enabled": true,
                    "config": {"type":"webhook","webhook":{"forward_headers":true,"auto_respond":true}},
                    "operation_id": null,
                    "folder_path": ""
                }
            ]
        }"#;

        let result = parse_json_endpoint_file(json);
        assert!(result.is_ok());
        let file = result.unwrap();
        assert_eq!(file.endpoints.len(), 3);
    }

    #[test]
    fn test_filter_endpoints_multiple_paths() {
        let endpoints = vec![
            create_test_endpoint("/users", HttpMethod::GET),
            create_test_endpoint("/products", HttpMethod::GET),
            create_test_endpoint("/orders", HttpMethod::GET),
        ];

        let selected = vec![
            SelectedItem {
                path: "/users".to_string(),
                method: None,
                status_code: None,
            },
            SelectedItem {
                path: "/orders".to_string(),
                method: None,
                status_code: None,
            },
        ];

        let result = filter_endpoints(endpoints, &selected);

        assert_eq!(result.len(), 2);
        let paths: Vec<_> = result.iter().map(|e| e.path.as_str()).collect();
        assert!(paths.contains(&"/users"));
        assert!(paths.contains(&"/orders"));
    }
}
