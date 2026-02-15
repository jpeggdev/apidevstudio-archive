use apidevstudio_core::models::{Flow, FlowRun, NewFlow, UpdateFlowData};
use apidevstudio_core::{validate_uuid, Database};
use crate::server::ServerManager;
use tauri::State;

#[tauri::command]
pub async fn create_flow(
    db: State<'_, Database>,
    new_flow: NewFlow,
) -> Result<Flow, String> {
    validate_uuid(&new_flow.project_id)?;
    db.create_flow(new_flow).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_flows(
    db: State<'_, Database>,
    project_id: String,
) -> Result<Vec<Flow>, String> {
    validate_uuid(&project_id)?;
    db.get_flows(&project_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn update_flow(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    id: String,
    data: UpdateFlowData,
) -> Result<Flow, String> {
    validate_uuid(&id)?;
    let flow = db.update_flow(&id, data).map_err(|e| e.to_string())?;
    let _ = server_manager.reload_flows(&flow.project_id);
    Ok(flow)
}

#[tauri::command]
pub async fn delete_flow(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    id: String,
) -> Result<(), String> {
    validate_uuid(&id)?;
    // Get project_id before deleting so we can reload
    let flow = db.get_flow(&id).map_err(|e| e.to_string())?;
    db.delete_flow(&id).map_err(|e| e.to_string())?;
    let _ = server_manager.reload_flows(&flow.project_id);
    Ok(())
}

#[tauri::command]
pub async fn activate_flow(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    id: String,
) -> Result<Flow, String> {
    validate_uuid(&id)?;
    let flow = db.update_flow(&id, UpdateFlowData {
        enabled: Some(true),
        name: None,
        description: None,
        nodes: None,
        edges: None,
    }).map_err(|e| e.to_string())?;
    let _ = server_manager.reload_flows(&flow.project_id);
    Ok(flow)
}

#[tauri::command]
pub async fn deactivate_flow(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    id: String,
) -> Result<Flow, String> {
    validate_uuid(&id)?;
    let flow = db.update_flow(&id, UpdateFlowData {
        enabled: Some(false),
        name: None,
        description: None,
        nodes: None,
        edges: None,
    }).map_err(|e| e.to_string())?;
    let _ = server_manager.reload_flows(&flow.project_id);
    Ok(flow)
}

#[tauri::command]
pub async fn trigger_flow(
    db: State<'_, Database>,
    server_manager: State<'_, ServerManager>,
    id: String,
) -> Result<String, String> {
    validate_uuid(&id)?;

    // Get the flow to find its project_id
    let flow = db.get_flow(&id).map_err(|e| e.to_string())?;

    if !flow.enabled {
        return Err("Flow must be enabled before triggering. Activate it first.".to_string());
    }

    // Trigger the flow and get the run ID
    let run_id = server_manager.trigger_flow(&flow.project_id, &id)?;

    Ok(run_id)
}

#[tauri::command]
pub async fn get_flow_runs(
    db: State<'_, Database>,
    flow_id: String,
    limit: Option<u32>,
) -> Result<Vec<FlowRun>, String> {
    validate_uuid(&flow_id)?;
    db.get_flow_runs(&flow_id, limit.unwrap_or(50))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_project_flow_runs(
    db: State<'_, Database>,
    project_id: String,
    limit: Option<u32>,
) -> Result<Vec<FlowRun>, String> {
    validate_uuid(&project_id)?;
    db.get_flow_runs_for_project(&project_id, limit.unwrap_or(50))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn clear_project_flow_runs(
    db: State<'_, Database>,
    project_id: String,
) -> Result<(), String> {
    validate_uuid(&project_id)?;
    db.clear_flow_runs_for_project(&project_id)
        .map_err(|e| e.to_string())
}
