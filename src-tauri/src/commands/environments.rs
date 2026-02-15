use crate::server::ServerManager;
use apidevstudio_core::models::{Environment, NewEnvironment, UpdateEnvironmentData};
use apidevstudio_core::{validate_uuid, Database};
use tauri::State;

fn check_pro(db: &Database) -> Result<(), String> {
    let info = db.get_license_info().map_err(|e| e.to_string())?;
    if info.status != "pro" {
        return Err(
            "Environment variables require a Pro license. Upgrade to unlock this feature."
                .to_string(),
        );
    }
    Ok(())
}

#[tauri::command]
pub async fn create_environment(
    db: State<'_, Database>,
    new_env: NewEnvironment,
) -> Result<Environment, String> {
    check_pro(&db)?;
    if let Some(ref pid) = new_env.project_id {
        validate_uuid(pid)?;
    }
    db.create_environment(new_env).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_environments(
    db: State<'_, Database>,
    project_id: Option<String>,
) -> Result<Vec<Environment>, String> {
    check_pro(&db)?;
    if let Some(ref pid) = project_id {
        validate_uuid(pid)?;
    }
    db.get_environments(project_id.as_deref())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_active_environment(
    db: State<'_, Database>,
    project_id: String,
) -> Result<Option<Environment>, String> {
    check_pro(&db)?;
    validate_uuid(&project_id)?;
    db.get_active_environment(&project_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn update_environment(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    id: String,
    data: UpdateEnvironmentData,
) -> Result<Environment, String> {
    check_pro(&db)?;
    validate_uuid(&id)?;
    let env = db
        .update_environment(&id, data)
        .map_err(|e| e.to_string())?;

    // If this environment is the default for any project, reload env vars on running servers
    // Look up all projects that use this env as their default
    let projects = db.get_all_projects().map_err(|e| e.to_string())?;
    for project in &projects {
        if project.default_environment_id.as_deref() == Some(&env.id) {
            let _ = server_manager.reload_env_vars(&project.id);
        }
    }

    Ok(env)
}

#[tauri::command]
pub async fn set_active_environment(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    project_id: String,
    environment_id: Option<String>,
) -> Result<(), String> {
    check_pro(&db)?;
    validate_uuid(&project_id)?;
    if let Some(ref env_id) = environment_id {
        validate_uuid(env_id)?;
    }
    db.set_active_environment(&project_id, environment_id.as_deref())
        .map_err(|e| e.to_string())?;

    // Reload env vars on running server
    let _ = server_manager.reload_env_vars(&project_id);

    Ok(())
}

#[tauri::command]
pub async fn delete_environment(db: State<'_, Database>, id: String) -> Result<(), String> {
    check_pro(&db)?;
    validate_uuid(&id)?;
    db.delete_environment(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn duplicate_environment(
    db: State<'_, Database>,
    id: String,
    new_name: String,
) -> Result<Environment, String> {
    check_pro(&db)?;
    validate_uuid(&id)?;
    db.duplicate_environment(&id, new_name)
        .map_err(|e| e.to_string())
}
