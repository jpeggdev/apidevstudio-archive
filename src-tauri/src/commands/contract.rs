use apidevstudio_core::import::parse_openapi_content;
use apidevstudio_core::validation::contract::{
    validate_request, ContractSummary, RequestData, ValidationResult, ValidationStatus,
};
use apidevstudio_core::{fetch_openapi_from_url, validate_uuid, Database, LocalDatabase};
use sha2::{Digest, Sha256};
use tauri::State;

/// Validate a single request against the project's contract spec
#[tauri::command]
pub async fn validate_request_against_contract(
    project_id: String,
    request_id: String,
    db: State<'_, Database>,
    local_db: State<'_, LocalDatabase>,
) -> Result<ValidationResult, String> {
    validate_uuid(&project_id)?;
    validate_uuid(&request_id)?;

    // Check Pro license
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Contract validation is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Get the project to find the contract spec path
    let project = db.get_project(&project_id).map_err(|e| e.to_string())?;

    let spec_path = project.settings.contract_spec_path.ok_or_else(|| {
        "No contract spec configured for this project. Set a spec path in project settings."
            .to_string()
    })?;

    // Defense-in-depth: validate path even though it came from database
    use crate::utils::validate_file_path;
    validate_file_path(&spec_path)?;

    // Parse the OpenAPI spec
    let spec_content = std::fs::read_to_string(&spec_path)
        .map_err(|_| format!("Failed to read contract spec file: {}", spec_path))?;

    let spec = parse_openapi_content(&spec_content)?;

    // Get the request from local db
    let request = local_db
        .get_request(&request_id)
        .map_err(|e| e.to_string())?;

    // Build RequestData from the logged request
    let request_data = RequestData {
        id: request.id,
        method: request.method,
        path: request.path,
        status_code: request.status_code,
        response_headers: request.response_headers,
        response_body: request.response_body,
        timestamp: request.timestamp,
    };

    Ok(validate_request(&spec, &request_data))
}

/// Validate all recent requests for a specific endpoint against the contract
#[tauri::command]
pub async fn validate_endpoint_contract(
    project_id: String,
    endpoint_id: String,
    db: State<'_, Database>,
    local_db: State<'_, LocalDatabase>,
) -> Result<Vec<ValidationResult>, String> {
    validate_uuid(&project_id)?;
    validate_uuid(&endpoint_id)?;

    // Check Pro license
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Contract validation is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Get the project to find the contract spec path
    let project = db.get_project(&project_id).map_err(|e| e.to_string())?;

    let spec_path = project
        .settings
        .contract_spec_path
        .ok_or_else(|| "No contract spec configured for this project.".to_string())?;

    // Defense-in-depth: validate path even though it came from database
    use crate::utils::validate_file_path;
    validate_file_path(&spec_path)?;

    // Parse the OpenAPI spec
    let spec_content = std::fs::read_to_string(&spec_path)
        .map_err(|_| format!("Failed to read contract spec file: {}", spec_path))?;

    let spec = parse_openapi_content(&spec_content)?;

    // Get requests for the endpoint
    let filters = apidevstudio_core::models::RequestFilters {
        method: None,
        status_code: None,
        starred_only: false,
        limit: 100,
    };

    let requests = local_db
        .get_requests(&project_id, filters)
        .map_err(|e| e.to_string())?;

    // Filter to requests for this specific endpoint
    let endpoint_requests: Vec<_> = requests
        .into_iter()
        .filter(|r| r.endpoint_id.as_deref() == Some(&endpoint_id))
        .collect();

    // Validate each request
    let results: Vec<ValidationResult> = endpoint_requests
        .into_iter()
        .map(|request| {
            let request_data = RequestData {
                id: request.id,
                method: request.method,
                path: request.path,
                status_code: request.status_code,
                response_headers: request.response_headers,
                response_body: request.response_body,
                timestamp: request.timestamp,
            };
            validate_request(&spec, &request_data)
        })
        .collect();

    Ok(results)
}

/// Get a summary of contract validation status for a project
#[tauri::command]
pub async fn get_contract_status(
    project_id: String,
    db: State<'_, Database>,
    local_db: State<'_, LocalDatabase>,
) -> Result<ContractSummary, String> {
    validate_uuid(&project_id)?;

    // Check Pro license
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Contract validation is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Get the project to find the contract spec path
    let project = db.get_project(&project_id).map_err(|e| e.to_string())?;

    let spec_path = match &project.settings.contract_spec_path {
        Some(path) => path.clone(),
        None => {
            // No spec configured - return empty summary
            return Ok(ContractSummary {
                project_id,
                total_checked: 0,
                passed: 0,
                failed: 0,
                warnings: 0,
                skipped: 0,
                results: Vec::new(),
            });
        }
    };

    // Defense-in-depth: validate path even though it came from database
    use crate::utils::validate_file_path;
    validate_file_path(&spec_path)?;

    // Parse the OpenAPI spec
    let spec_content = std::fs::read_to_string(&spec_path)
        .map_err(|_| format!("Failed to read contract spec file: {}", spec_path))?;

    let spec = parse_openapi_content(&spec_content)?;

    // Get recent requests for the project
    let filters = apidevstudio_core::models::RequestFilters {
        method: None,
        status_code: None,
        starred_only: false,
        limit: 200,
    };

    let requests = local_db
        .get_requests(&project_id, filters)
        .map_err(|e| e.to_string())?;

    // Validate each request
    let results: Vec<ValidationResult> = requests
        .into_iter()
        .map(|request| {
            let request_data = RequestData {
                id: request.id,
                method: request.method,
                path: request.path,
                status_code: request.status_code,
                response_headers: request.response_headers,
                response_body: request.response_body,
                timestamp: request.timestamp,
            };
            validate_request(&spec, &request_data)
        })
        .collect();

    // Compute summary counts
    let passed = results
        .iter()
        .filter(|r| r.status == ValidationStatus::Pass)
        .count();
    let failed = results
        .iter()
        .filter(|r| r.status == ValidationStatus::Fail)
        .count();
    let warnings = results
        .iter()
        .filter(|r| r.status == ValidationStatus::Warn)
        .count();
    let skipped = results
        .iter()
        .filter(|r| r.status == ValidationStatus::Skipped)
        .count();

    Ok(ContractSummary {
        project_id,
        total_checked: results.len(),
        passed,
        failed,
        warnings,
        skipped,
        results,
    })
}

/// Compute SHA-256 hash of content and return hex string
fn compute_sha256(content: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(content.as_bytes());
    hex::encode(hasher.finalize())
}

/// Set or clear the contract spec path for a project
#[tauri::command]
pub async fn set_contract_spec(
    project_id: String,
    spec_path: Option<String>,
    db: State<'_, Database>,
) -> Result<(), String> {
    use crate::utils::validate_file_path;

    validate_uuid(&project_id)?;

    // Check Pro license
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Contract validation is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Validate the spec file and compute hash if a path is provided
    let spec_hash = if let Some(ref path) = spec_path {
        // Validate file path to prevent path traversal attacks
        validate_file_path(path)?;

        let content = std::fs::read_to_string(path)
            .map_err(|_| format!("Failed to read spec file: {}", path))?;

        // Parse to validate it's a valid OpenAPI spec
        parse_openapi_content(&content)?;

        Some(compute_sha256(&content))
    } else {
        None
    };

    // Get current project settings and update
    let project = db.get_project(&project_id).map_err(|e| e.to_string())?;

    let mut settings = project.settings;
    settings.contract_spec_path = spec_path;
    settings.contract_spec_hash = spec_hash;
    // Clear URL since this is a local file
    settings.contract_spec_url = None;

    let update_data = apidevstudio_core::models::UpdateProjectData {
        settings: Some(settings),
        ..Default::default()
    };

    db.update_project(&project_id, update_data)
        .map_err(|e| e.to_string())?;

    Ok(())
}

/// Import a contract spec from a URL, save locally, and set as project contract spec
#[tauri::command]
pub async fn import_contract_from_url(
    project_id: String,
    url: String,
    db: State<'_, Database>,
) -> Result<(), String> {
    validate_uuid(&project_id)?;

    // Check Pro license
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Contract validation is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Fetch the spec from the URL (includes SSRF protection)
    let content = fetch_openapi_from_url(&url, None)
        .await
        .map_err(|e| format!("Failed to fetch spec from URL: {}", e))?;

    // Validate it's a valid OpenAPI spec
    parse_openapi_content(&content)?;

    // Compute hash of the content
    let hash = compute_sha256(&content);

    // Determine file extension from content (JSON vs YAML)
    let extension = if content.trim_start().starts_with('{') {
        "json"
    } else {
        "yaml"
    };

    // Save to project directory as local cache
    let project = db.get_project(&project_id).map_err(|e| e.to_string())?;
    let spec_filename = format!("contract-spec.{}", extension);
    let spec_path = std::path::Path::new(&project.path).join(&spec_filename);

    std::fs::write(&spec_path, &content)
        .map_err(|e| format!("Failed to save spec file: {}", e))?;

    let spec_path_str = spec_path
        .to_str()
        .ok_or_else(|| "Invalid path encoding".to_string())?
        .to_string();

    // Update project settings
    let mut settings = project.settings;
    settings.contract_spec_path = Some(spec_path_str);
    settings.contract_spec_url = Some(url);
    settings.contract_spec_hash = Some(hash);

    let update_data = apidevstudio_core::models::UpdateProjectData {
        settings: Some(settings),
        ..Default::default()
    };

    db.update_project(&project_id, update_data)
        .map_err(|e| e.to_string())?;

    Ok(())
}

/// Check if the remote contract spec has changed since last import
#[tauri::command]
pub async fn check_contract_drift(
    project_id: String,
    db: State<'_, Database>,
) -> Result<DriftStatus, String> {
    validate_uuid(&project_id)?;

    // Check Pro license
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Contract validation is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    let project = db.get_project(&project_id).map_err(|e| e.to_string())?;

    let url = project
        .settings
        .contract_spec_url
        .ok_or_else(|| "No contract spec URL configured for this project.".to_string())?;

    let stored_hash = project
        .settings
        .contract_spec_hash
        .ok_or_else(|| "No contract spec hash stored. Re-import the spec from URL.".to_string())?;

    // Re-fetch from URL
    let content = match fetch_openapi_from_url(&url, None).await {
        Ok(content) => content,
        Err(e) => {
            return Ok(DriftStatus {
                status: DriftStatusKind::Error,
                message: format!("Failed to fetch spec: {}", e),
            });
        }
    };

    // Compare hashes
    let new_hash = compute_sha256(&content);

    if new_hash == stored_hash {
        Ok(DriftStatus {
            status: DriftStatusKind::Unchanged,
            message: "Contract spec is up to date.".to_string(),
        })
    } else {
        Ok(DriftStatus {
            status: DriftStatusKind::Changed,
            message: "The remote spec has changed since last import.".to_string(),
        })
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum DriftStatusKind {
    Unchanged,
    Changed,
    Error,
}

#[derive(serde::Serialize)]
pub struct DriftStatus {
    pub status: DriftStatusKind,
    pub message: String,
}
