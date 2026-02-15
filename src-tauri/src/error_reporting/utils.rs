//! Shared utilities for error reporting

use apidevstudio_core::error_reporting::{
    BreadcrumbCollector, Breadcrumbs, CommandBreadcrumb, DatabaseBreadcrumb, EndpointChange,
    ServerEvent,
};
use std::sync::Arc;

/// Convert breadcrumb entries from the collector into structured breadcrumbs
pub fn convert_breadcrumbs(collector: &Arc<BreadcrumbCollector>, limit: usize) -> Breadcrumbs {
    let entries = collector.get_recent(limit, None).unwrap_or_default();

    let mut tauri_commands = Vec::new();
    let mut database_operations = Vec::new();
    let mut server_events = Vec::new();
    let mut endpoint_changes = Vec::new();

    for entry in entries {
        match entry.category.as_str() {
            "tauri_command" => {
                if let Ok(data) = serde_json::from_str::<serde_json::Value>(&entry.data) {
                    tauri_commands.push(CommandBreadcrumb {
                        command: data["command"].as_str().unwrap_or("unknown").to_string(),
                        duration_ms: data["duration_ms"].as_u64().unwrap_or(0),
                        success: data["success"].as_bool().unwrap_or(false),
                        error_message: data["error_message"].as_str().map(|s| s.to_string()),
                        timestamp: entry.timestamp,
                    });
                }
            }
            "database" => {
                if let Ok(data) = serde_json::from_str::<serde_json::Value>(&entry.data) {
                    database_operations.push(DatabaseBreadcrumb {
                        table: data["table"].as_str().unwrap_or("unknown").to_string(),
                        operation: data["operation"].as_str().unwrap_or("unknown").to_string(),
                        duration_ms: data["duration_ms"].as_u64().unwrap_or(0),
                        rows_affected: data["rows_affected"].as_u64().map(|v| v as usize),
                        timestamp: entry.timestamp,
                    });
                }
            }
            "server" => {
                if let Ok(data) = serde_json::from_str::<serde_json::Value>(&entry.data) {
                    server_events.push(ServerEvent {
                        project_id: data["project_id"].as_str().unwrap_or("unknown").to_string(),
                        event: data["event"].as_str().unwrap_or("unknown").to_string(),
                        details: data["details"].as_str().map(|s| s.to_string()),
                        timestamp: entry.timestamp,
                    });
                }
            }
            "endpoint" => {
                if let Ok(data) = serde_json::from_str::<serde_json::Value>(&entry.data) {
                    endpoint_changes.push(EndpointChange {
                        endpoint_id: data["endpoint_id"]
                            .as_str()
                            .unwrap_or("unknown")
                            .to_string(),
                        action: data["action"].as_str().unwrap_or("unknown").to_string(),
                        timestamp: entry.timestamp,
                    });
                }
            }
            _ => {}
        }
    }

    Breadcrumbs {
        tauri_commands,
        database_operations,
        server_events,
        endpoint_changes,
    }
}
