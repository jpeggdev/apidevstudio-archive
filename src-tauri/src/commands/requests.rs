use apidevstudio_core::models::{LoggedRequest, Request, RequestFilters};
use apidevstudio_core::{validate_uuid, Database, LocalDatabase};
use tauri::State;

// NOTE: Requests are stored in local.db (LocalDatabase) rather than project.db (Database)
// because they contain sensitive data like auth headers, cookies, and tokens.
// See docs/security/security-decisions.md HIGH-09 for details.

#[tauri::command]
pub async fn log_request(
    db: State<'_, Database>,
    local_db: State<'_, LocalDatabase>,
    request: LoggedRequest,
) -> Result<String, String> {
    validate_uuid(&request.project_id)?;
    let project_id = request.project_id.clone();

    // Log the request first
    let id = local_db.log_request(request).map_err(|e| e.to_string())?;

    // Check license limits and auto-rotate if needed
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if let Some(max_requests) = license_info.limits.max_requests {
        // Get current request count for this project
        let filters = RequestFilters {
            limit: max_requests as usize + 10,
            ..Default::default()
        };
        let requests = local_db
            .get_requests(&project_id, filters)
            .map_err(|e| e.to_string())?;

        if requests.len() > max_requests as usize {
            // Delete oldest requests (keep only max_requests)
            let to_delete: Vec<String> = requests
                .into_iter()
                .skip(max_requests as usize)
                .map(|r| r.id)
                .collect();

            if !to_delete.is_empty() {
                local_db
                    .delete_requests(to_delete)
                    .map_err(|e| e.to_string())?;
            }
        }
    }

    Ok(id)
}

#[tauri::command]
pub async fn get_request(
    local_db: State<'_, LocalDatabase>,
    id: String,
) -> Result<Request, String> {
    validate_uuid(&id)?;
    local_db.get_request(id).map_err(Into::into)
}

#[tauri::command]
pub async fn get_requests(
    local_db: State<'_, LocalDatabase>,
    project_id: String,
    filters: RequestFilters,
) -> Result<Vec<Request>, String> {
    validate_uuid(&project_id)?;
    local_db
        .get_requests(project_id, filters)
        .map_err(Into::into)
}

#[tauri::command]
pub async fn star_request(
    local_db: State<'_, LocalDatabase>,
    id: String,
    starred: bool,
) -> Result<(), String> {
    validate_uuid(&id)?;
    local_db.star_request(id, starred).map_err(Into::into)
}

#[tauri::command]
pub async fn delete_requests(
    local_db: State<'_, LocalDatabase>,
    ids: Vec<String>,
) -> Result<(), String> {
    // Validate all IDs before proceeding
    for id in &ids {
        validate_uuid(id)?;
    }
    local_db.delete_requests(ids).map_err(Into::into)
}

#[tauri::command]
pub async fn delete_all_requests(
    local_db: State<'_, LocalDatabase>,
    project_id: String,
) -> Result<(), String> {
    validate_uuid(&project_id)?;
    local_db.delete_all_requests(project_id).map_err(Into::into)
}
