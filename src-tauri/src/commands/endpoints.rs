use crate::error_reporting::track_command;
use crate::server::ServerManager;
use apidevstudio_core::error_reporting::BreadcrumbCollector;
use apidevstudio_core::models::{Endpoint, HttpMethod, NewEndpoint, UpdateEndpointData};
use apidevstudio_core::{validate_endpoint_path, validate_uuid, Database};
use std::sync::Arc;
use tauri::State;

#[tauri::command]
pub async fn create_endpoint(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    breadcrumbs: State<'_, Arc<BreadcrumbCollector>>,
    endpoint: NewEndpoint,
) -> Result<Endpoint, String> {
    let project_id = endpoint.project_id.clone();
    let result = track_command(&breadcrumbs, "create_endpoint", || {
        validate_uuid(&endpoint.project_id)?;
        validate_endpoint_path(&endpoint.path)?;

        // Check license limits
        let license_info = db.get_license_info().map_err(|e| e.to_string())?;
        if let Some(max_endpoints) = license_info.limits.max_endpoints {
            let current_count = db
                .get_endpoints(&endpoint.project_id)
                .map(|e| e.len() as u32)
                .unwrap_or(0);
            if current_count >= max_endpoints {
                return Err(format!(
                    "Free tier limit reached: {} endpoints per project. Upgrade to Pro for unlimited endpoints.",
                    max_endpoints
                ));
            }
        }

        db.create_endpoint(endpoint).map_err(|e| e.to_string())
    });
    if result.is_ok() {
        let _ = server_manager.reload_endpoints(&project_id);
    }
    result
}

#[tauri::command]
pub async fn get_endpoint(db: State<'_, Database>, id: String) -> Result<Endpoint, String> {
    validate_uuid(&id)?;
    db.get_endpoint(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_endpoints(
    db: State<'_, Database>,
    project_id: String,
) -> Result<Vec<Endpoint>, String> {
    validate_uuid(&project_id)?;
    db.get_endpoints(&project_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn update_endpoint(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    id: String,
    data: UpdateEndpointData,
) -> Result<Endpoint, String> {
    validate_uuid(&id)?;

    if let Some(ref path) = data.path {
        validate_endpoint_path(path)?;
    }

    let result = db.update_endpoint(&id, data).map_err(|e| e.to_string())?;
    let _ = server_manager.reload_endpoints(&result.project_id);
    Ok(result)
}

#[tauri::command]
pub async fn delete_endpoint(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    id: String,
) -> Result<(), String> {
    validate_uuid(&id)?;
    let endpoint = db.get_endpoint(&id).map_err(|e| e.to_string())?;
    db.delete_endpoint(&id).map_err(|e| e.to_string())?;
    let _ = server_manager.reload_endpoints(&endpoint.project_id);
    Ok(())
}

/// Restore an endpoint with its original ID (for undo/redo)
#[tauri::command]
pub async fn restore_endpoint(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    endpoint: Endpoint,
) -> Result<Endpoint, String> {
    validate_uuid(&endpoint.project_id)?;
    let result = db.restore_endpoint(endpoint).map_err(|e| e.to_string())?;
    let _ = server_manager.reload_endpoints(&result.project_id);
    Ok(result)
}

/// Restore multiple endpoints at once (for project undo/redo)
#[tauri::command]
pub async fn restore_endpoints(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    project_id: String,
    endpoints_to_restore: Vec<Endpoint>,
) -> Result<Vec<Endpoint>, String> {
    validate_uuid(&project_id)?;

    let mut restored = Vec::new();
    for endpoint in endpoints_to_restore {
        // Check if endpoint already exists (avoid duplicates)
        if db.get_endpoint(&endpoint.id).is_ok() {
            // Already exists, skip
            continue;
        }
        let result = db.restore_endpoint(endpoint).map_err(|e| e.to_string())?;
        restored.push(result);
    }

    if !restored.is_empty() {
        let _ = server_manager.reload_endpoints(&project_id);
    }
    Ok(restored)
}

#[tauri::command]
pub async fn find_endpoint_by_method_path(
    db: State<'_, Database>,
    project_id: String,
    method: HttpMethod,
    path: String,
) -> Result<Option<Endpoint>, String> {
    validate_uuid(&project_id)?;
    db.find_endpoint_by_method_path(&project_id, &method, &path)
        .map_err(|e| e.to_string())
}
