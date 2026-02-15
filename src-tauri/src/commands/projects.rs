use crate::error_reporting::track_command;
use apidevstudio_core::error_reporting::BreadcrumbCollector;
use apidevstudio_core::models::{Project, UpdateProjectData};
use apidevstudio_core::{validate_port, validate_uuid, Database};
use std::sync::Arc;
use tauri::State;

#[tauri::command]
pub async fn create_project(
    db: State<'_, Database>,
    breadcrumbs: State<'_, Arc<BreadcrumbCollector>>,
    name: String,
    port: u16,
) -> Result<Project, String> {
    track_command(&breadcrumbs, "create_project", || {
        // Check license limits
        let license_info = db.get_license_info().map_err(|e| e.to_string())?;
        if let Some(max_projects) = license_info.limits.max_projects {
            let current_count = db.get_all_projects().map_err(|e| e.to_string())?.len() as u32;
            if current_count >= max_projects {
                return Err(format!(
                    "Free tier limit reached: {} project(s). Upgrade to Pro for unlimited projects.",
                    max_projects
                ));
            }
        }

        // Validate port is in non-privileged range
        validate_port(port).map_err(|e| e.to_string())?;

        // Create the project record in the database
        db.create_project(name, port, String::new())
            .map_err(|e| e.to_string())
    })
}

#[tauri::command]
pub async fn get_project(db: State<'_, Database>, id: String) -> Result<Project, String> {
    validate_uuid(&id)?;
    db.get_project(id).map_err(Into::into)
}

#[tauri::command]
pub async fn get_projects(
    db: State<'_, Database>,
    breadcrumbs: State<'_, Arc<BreadcrumbCollector>>,
) -> Result<Vec<Project>, String> {
    track_command(&breadcrumbs, "get_projects", || {
        db.get_all_projects().map_err(Into::into)
    })
}

#[tauri::command]
pub async fn update_project(
    db: State<'_, Database>,
    id: String,
    data: UpdateProjectData,
) -> Result<Project, String> {
    validate_uuid(&id)?;
    // Validate port if provided
    if let Some(port) = data.port {
        validate_port(port).map_err(|e| e.to_string())?;
    }
    db.update_project(id, data).map_err(Into::into)
}

#[tauri::command]
pub async fn delete_project(db: State<'_, Database>, id: String) -> Result<(), String> {
    validate_uuid(&id)?;
    // CASCADE will delete all endpoints for this project
    db.delete_project(id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn restore_project(db: State<'_, Database>, project: Project) -> Result<Project, String> {
    validate_uuid(&project.id)?;
    db.restore_project(project).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn update_project_running_status(
    db: State<'_, Database>,
    id: String,
    is_running: bool,
) -> Result<(), String> {
    validate_uuid(&id)?;
    db.update_project_running_status(id, is_running)
        .map_err(Into::into)
}

#[tauri::command]
pub async fn duplicate_project(
    db: State<'_, Database>,
    source_id: String,
    new_name: String,
) -> Result<Project, String> {
    validate_uuid(&source_id)?;

    // Check Pro license - duplication is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Project duplication is a Pro feature. Please upgrade to Pro.".to_string());
    }

    // Get the source project
    let source_project = db.get_project(&source_id).map_err(|e| e.to_string())?;

    // Find next available port
    let all_projects = db.get_all_projects().map_err(|e| e.to_string())?;
    let used_ports: Vec<u16> = all_projects.iter().map(|p| p.port).collect();
    let mut new_port = source_project.port + 1;
    while used_ports.contains(&new_port) && new_port < 65535 {
        new_port += 1;
    }
    if new_port >= 65535 {
        // Try searching from 3001 upward
        new_port = 3001;
        while used_ports.contains(&new_port) && new_port < 65535 {
            new_port += 1;
        }
    }

    // Create the new project record in the database
    let new_project = db
        .create_project(new_name, new_port, String::new())
        .map_err(|e| e.to_string())?;

    // Copy endpoints from source project to new project
    let source_endpoints = db.get_endpoints(&source_id).unwrap_or_default();

    for endpoint in source_endpoints {
        let new_endpoint = apidevstudio_core::models::NewEndpoint {
            project_id: new_project.id.clone(),
            endpoint_type: endpoint.endpoint_type,
            name: endpoint.name,
            path: endpoint.path,
            method: endpoint.method,
            config: endpoint.config,
            operation_id: None,
        };
        db.create_endpoint(new_endpoint)
            .map_err(|e| e.to_string())?;
    }

    Ok(new_project)
}

#[tauri::command]
pub async fn archive_project(db: State<'_, Database>, id: String) -> Result<(), String> {
    validate_uuid(&id)?;

    // Check Pro license - archiving is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Archiving projects is a Pro feature. Please upgrade to Pro.".to_string());
    }

    db.archive_project(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn unarchive_project(db: State<'_, Database>, id: String) -> Result<(), String> {
    validate_uuid(&id)?;
    db.unarchive_project(&id).map_err(|e| e.to_string())
}
