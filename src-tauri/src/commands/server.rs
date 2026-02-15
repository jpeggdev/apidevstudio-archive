use crate::server::{ServerManager, ServerStartResult};
use crate::tunnel::TunnelManager;
use apidevstudio_core::{validate_port, validate_uuid, Database, LocalDatabase, PORT_MAX};
use tauri::State;

#[tauri::command]
pub async fn start_server(
    db: State<'_, Database>,
    local_db: State<'_, LocalDatabase>,
    server_manager: State<'_, ServerManager>,
    project_id: String,
) -> Result<ServerStartResult, String> {
    validate_uuid(&project_id)?;
    let project = db.get_project(&project_id)?;
    let result = server_manager
        .start_server_async(&db, &local_db, project_id.clone(), project.port)
        .await?;
    db.update_project_running_status(&project_id, true)?;
    Ok(result)
}

#[tauri::command]
pub async fn stop_server(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    tunnel_manager: State<'_, TunnelManager>,
    project_id: String,
) -> Result<(), String> {
    validate_uuid(&project_id)?;
    if tunnel_manager.is_tunnel_running(&project_id) {
        tunnel_manager.stop_tunnel(&project_id)?;
    }
    server_manager.stop_server(&project_id)?;
    db.update_project_running_status(&project_id, false)?;
    Ok(())
}

#[tauri::command]
pub async fn is_server_running(
    server_manager: State<'_, ServerManager>,
    project_id: String,
) -> Result<bool, String> {
    validate_uuid(&project_id)?;
    Ok(server_manager.is_running(&project_id))
}

#[tauri::command]
pub async fn check_port_available(port: u16) -> Result<bool, String> {
    // Validate port is in non-privileged range first
    validate_port(port).map_err(|e| e.to_string())?;
    Ok(ServerManager::is_port_available(port))
}

#[tauri::command]
pub async fn find_available_port(start_port: u16) -> Result<u16, String> {
    // Validate port is in non-privileged range first
    validate_port(start_port).map_err(|e| e.to_string())?;
    ServerManager::find_available_port(start_port).ok_or_else(|| {
        format!(
            "No available ports found in range {}-{}",
            start_port,
            start_port.saturating_add(100).min(PORT_MAX)
        )
    })
}
