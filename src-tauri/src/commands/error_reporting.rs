use crate::error_reporting::{
    collector::StateCollector, generator::ReportGenerator, utils::convert_breadcrumbs,
    ReportStorage,
};
use apidevstudio_core::db::ErrorReportMetadata;
use apidevstudio_core::error_reporting::*;
use apidevstudio_core::{Database, LocalDatabase};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::{Manager, State};

#[tauri::command]
pub async fn list_error_reports(
    db: State<'_, Database>,
) -> Result<Vec<ErrorReportMetadata>, String> {
    db.get_error_reports().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_error_report_content(
    storage: State<'_, ReportStorage>,
    id: String,
    format: String,
) -> Result<String, String> {
    // Validate report ID is a valid UUID
    uuid::Uuid::parse_str(&id)
        .map_err(|_| "Invalid report ID: must be a valid UUID".to_string())?;
    storage.read_report_file(&id, &format)
}

#[tauri::command]
pub async fn delete_error_report(
    storage: State<'_, ReportStorage>,
    id: String,
) -> Result<(), String> {
    // Validate report ID is a valid UUID
    uuid::Uuid::parse_str(&id)
        .map_err(|_| "Invalid report ID: must be a valid UUID".to_string())?;
    storage.delete_report(&id)
}

#[tauri::command]
pub async fn delete_all_error_reports(storage: State<'_, ReportStorage>) -> Result<u32, String> {
    storage.delete_all_reports()
}

#[tauri::command]
pub async fn mark_error_report_submitted(
    db: State<'_, Database>,
    id: String,
    submitted_at: String,
) -> Result<(), String> {
    db.mark_error_report_submitted(&id, &submitted_at)
        .map_err(|e| e.to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JavaScriptError {
    pub message: String,
    pub stack: Option<String>,
    pub component_stack: Option<String>,
    pub url: Option<String>,
    pub line: Option<u32>,
    pub column: Option<u32>,
    pub timestamp: String,
}

#[tauri::command]
pub async fn report_javascript_error(
    error: JavaScriptError,
    app_handle: tauri::AppHandle,
    db: State<'_, Database>,
    local_db: State<'_, LocalDatabase>,
    server_manager: State<'_, crate::ServerManager>,
    breadcrumb_collector: State<'_, Arc<apidevstudio_core::error_reporting::BreadcrumbCollector>>,
    storage: State<'_, ReportStorage>,
) -> Result<String, String> {
    // 1. Create ErrorDetails from JavaScript error
    let mut stack_trace = error.stack.clone();

    // Append component stack if available
    if let Some(component_stack) = &error.component_stack {
        if let Some(ref mut stack) = stack_trace {
            stack.push_str("\n\nComponent Stack:\n");
            stack.push_str(component_stack);
        } else {
            stack_trace = Some(format!("Component Stack:\n{}", component_stack));
        }
    }

    let source_location = if let (Some(url), Some(line)) = (&error.url, error.line) {
        Some(SourceLocation {
            file: url.clone(),
            line,
            column: error.column,
        })
    } else {
        None
    };

    let error_details = ErrorDetails {
        error_type: "JavaScript Error".to_string(),
        message: error.message.clone(),
        stack_trace,
        error_chain: None,
        source_location,
        thread_name: Some("main (JavaScript)".to_string()),
        command_name: None,
    };

    // 2. Collect app state using StateCollector
    // Get app start time for uptime tracking
    let uptime_seconds = app_handle.state::<crate::AppStartTime>().elapsed_seconds();

    // Build collector with uptime and server manager
    let collector = StateCollector::new(
        Arc::new(db.inner().clone()),
        Arc::new(local_db.inner().clone()),
    )
    .with_uptime(uptime_seconds)
    .with_server_manager(server_manager.inner().clone());

    let developer_mode = collector.collect_app_settings(true).developer_mode;

    let app_metadata = collector.collect_app_metadata();
    let state = collector.collect_application_state(developer_mode);
    let http_activity = collector.collect_http_activity();
    let diagnostics = collector.collect_diagnostics(developer_mode);

    // 3. Get breadcrumbs
    let breadcrumbs = convert_breadcrumbs(breadcrumb_collector.inner(), 50);

    // 4. Create empty logs (JavaScript errors don't have backend logs)
    let logs = Logs {
        mcp_logs: vec![],
        app_logs: vec![],
        console_logs: None,
    };

    // 5. Create user context (minimal - we don't have navigation state from frontend yet)
    let context = UserContext {
        current_screen: "unknown".to_string(),
        selected_project_id: None,
        selected_endpoint_id: None,
        last_action: "javascript_error".to_string(),
        navigation_history: vec![],
    };

    // 6. Generate manual report (JavaScript errors are treated as "manual" type, not "crash")
    // We use generate_crash_report but with Manual type since the error came from frontend
    let mut report = ReportGenerator::generate_manual_report(
        error.message.clone(),
        breadcrumbs,
        state,
        app_metadata,
        context,
        http_activity,
        diagnostics,
        logs,
        developer_mode,
    );

    // Override error details with our JavaScript-specific error
    report.error = error_details;

    // 7. Save report
    let report_id = storage.save_report(&report)?;

    Ok(report_id)
}
