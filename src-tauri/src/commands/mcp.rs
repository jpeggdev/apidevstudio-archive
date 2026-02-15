use apidevstudio_core::{Database, LocalDatabase, LogEntry};
use tauri::State;

use crate::mcp::{McpManager, McpStartConfig, McpStatus};

#[tauri::command]
pub async fn start_mcp_server(
    db: State<'_, Database>,
    local_db: State<'_, LocalDatabase>,
    mcp_manager: State<'_, McpManager>,
    config: McpStartConfig,
) -> Result<McpStatus, String> {
    // Check Pro license - MCP Server is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("MCP Server is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    mcp_manager.start(&db, &local_db, config).await
}

#[tauri::command]
pub async fn stop_mcp_server(mcp_manager: State<'_, McpManager>) -> Result<(), String> {
    mcp_manager.stop()
}

#[tauri::command]
pub fn get_mcp_status(mcp_manager: State<'_, McpManager>) -> Result<McpStatus, String> {
    Ok(mcp_manager.status())
}

#[tauri::command]
pub async fn get_mcp_logs(
    mcp_manager: State<'_, McpManager>,
    limit: Option<usize>,
) -> Result<Vec<LogEntry>, String> {
    Ok(mcp_manager.get_logs(limit.unwrap_or(100)))
}

#[tauri::command]
pub async fn clear_mcp_logs(mcp_manager: State<'_, McpManager>) -> Result<(), String> {
    mcp_manager.clear_logs();
    Ok(())
}

#[tauri::command]
pub async fn is_mcp_running(mcp_manager: State<'_, McpManager>) -> Result<bool, String> {
    Ok(mcp_manager.is_running())
}
