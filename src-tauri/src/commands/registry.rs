use apidevstudio_core::import::{convert_to_endpoints, parse_openapi_content};
use apidevstudio_core::Database;
use serde::{Deserialize, Serialize};
use tauri::State;

const REGISTRY_API_BASE: &str = "https://apidevstudio-registry.jeff-pegg.workers.dev";

#[derive(Debug, Serialize, Deserialize)]
pub struct RegistryImportResult {
    pub success: bool,
    pub project_id: String,
    pub project_name: String,
    pub endpoint_count: usize,
}

#[tauri::command]
pub async fn import_from_registry(
    api_id: String,
    api_name: Option<String>,
    project_id: Option<String>,
    project_name: Option<String>,
    db: State<'_, Database>,
) -> Result<RegistryImportResult, String> {
    // Check Pro license
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Import is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Fetch spec from registry
    let spec_url = format!("{}/apis/{}/spec", REGISTRY_API_BASE, api_id);
    let client = reqwest::Client::new();
    let resp = client
        .get(&spec_url)
        .timeout(std::time::Duration::from_secs(30))
        .send()
        .await
        .map_err(|e| format!("Failed to fetch spec: {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("Registry returned status {}", resp.status()));
    }

    let body: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse response: {}", e))?;

    // The spec might be inline JSON or a redirect URL
    let spec_content =
        if let Some(spec_url_field) = body.get("spec_url").and_then(|v| v.as_str()) {
            // Spec is hosted externally, fetch it
            let spec_resp = client
                .get(spec_url_field)
                .timeout(std::time::Duration::from_secs(30))
                .send()
                .await
                .map_err(|e| format!("Failed to fetch external spec: {}", e))?;

            if !spec_resp.status().is_success() {
                return Err(format!(
                    "External spec URL returned {} — the spec may have moved or been removed",
                    spec_resp.status()
                ));
            }

            spec_resp
                .text()
                .await
                .map_err(|e| format!("Failed to read spec: {}", e))?
        } else {
            // Response IS the spec (returned directly from spec_data)
            body.to_string()
        };

    // Parse spec
    let spec = parse_openapi_content(&spec_content)?;

    // Get or create project
    let (target_project_id, target_project_name) = if let Some(pid) = project_id {
        let project = db.get_project(&pid).map_err(|e| e.to_string())?;
        (project.id.clone(), project.name.clone())
    } else {
        let name = project_name
            .or(api_name.clone())
            .unwrap_or_else(|| "Imported API".to_string());
        let project = db
            .create_project(name, 3000, String::new())
            .map_err(|e| e.to_string())?;
        (project.id.clone(), project.name.clone())
    };

    // Convert spec to endpoints using the core converter
    let endpoints_data = convert_to_endpoints(&spec, &target_project_id)?;

    // Create endpoints in the project
    let mut created_count = 0;
    for new_endpoint in endpoints_data {
        let path = new_endpoint.path.clone();
        match db.create_endpoint(new_endpoint) {
            Ok(_) => created_count += 1,
            Err(e) => log::warn!("Failed to create endpoint {}: {}", path, e),
        }
    }

    Ok(RegistryImportResult {
        success: true,
        project_id: target_project_id,
        project_name: target_project_name,
        endpoint_count: created_count,
    })
}

#[tauri::command]
pub async fn report_registry_import(api_id: String) -> Result<(), String> {
    // Fire-and-forget: increment import count on the registry
    let url = format!("{}/apis/{}/import", REGISTRY_API_BASE, api_id);
    let client = reqwest::Client::new();
    let _ = client
        .post(&url)
        .timeout(std::time::Duration::from_secs(5))
        .send()
        .await;
    Ok(())
}
