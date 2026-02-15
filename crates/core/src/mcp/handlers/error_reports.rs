//! Error Report Tool Handlers

use crate::error_reporting::ErrorReport;
use crate::mcp::protocol::{CallToolResult, JsonRpcError, McpToolDefinition};
use crate::mcp::tools::{ToolContext, ToolRegistry};
use crate::utils::Pipe;
use serde::Deserialize;
use serde_json::Value;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;

/// Register all error report tools
pub fn register_error_report_tools(registry: &mut ToolRegistry) {
    // replay_error_report
    registry.register(
        McpToolDefinition::new(
            "replay_error_report",
            "Load and analyze an error report for debugging. Reconstructs app state from crash/error snapshots. Only available in developer mode.",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "report_id": {
                        "type": "string",
                        "description": "The UUID of the error report to load (from error_reports table or ErrorReportManager UI)"
                    }
                },
                "required": ["report_id"]
            }),
        ),
        handle_replay_error_report,
    );
}

#[derive(Debug, Deserialize)]
struct ReplayErrorReportArgs {
    report_id: String,
}

async fn handle_replay_error_report(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    // Parse arguments
    let args: ReplayErrorReportArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    // Check developer mode
    let settings = ctx
        .db
        .get_settings()
        .map_err(|e| JsonRpcError::internal_error(format!("Failed to get settings: {}", e)))?;

    if !settings.developer_mode {
        return Err(JsonRpcError::new(
            -32001,
            "replay_error_report is only available in developer mode. Enable it in Settings > Developer.",
        ));
    }

    // Validate UUID format (prevent path traversal)
    uuid::Uuid::parse_str(&args.report_id)
        .map_err(|_| JsonRpcError::invalid_params("report_id must be a valid UUID"))?;

    // Get report path from database
    let report_meta = ctx
        .db
        .get_error_report(&args.report_id)
        .map_err(|e| JsonRpcError::internal_error(format!("Failed to get error report: {}", e)))?;

    let report_path = PathBuf::from(&report_meta.file_path);

    // Read report JSON
    let contents = fs::read_to_string(&report_path)
        .map_err(|e| JsonRpcError::internal_error(format!("Failed to read report file: {}", e)))?;

    // Parse ErrorReport
    let report: ErrorReport = serde_json::from_str(&contents)
        .map_err(|e| JsonRpcError::internal_error(format!("Failed to parse report JSON: {}", e)))?;

    // Generate formatted analysis
    let analysis = generate_analysis(&report);

    Ok(CallToolResult::success(serde_json::json!({
        "report_id": report.report_id,
        "analysis": analysis
    })))
}

fn generate_analysis(report: &ErrorReport) -> String {
    let mut output = String::new();

    // Header
    output.push_str(&format!(
        "# Error Report Analysis: {}\n\n",
        report.report_id
    ));

    // Error Summary
    output.push_str("## Error Summary\n");
    output.push_str(&format!("- **Type**: {:?}\n", report.report_type));
    output.push_str(&format!("- **Message**: {}\n", report.error.message));
    output.push_str(&format!("- **Occurred**: {}\n", report.timestamp));
    if let Some(loc) = &report.error.source_location {
        output.push_str(&format!("- **Source**: {}:{}\n", loc.file, loc.line));
    }
    if let Some(cmd) = &report.error.command_name {
        output.push_str(&format!("- **Command**: {}\n", cmd));
    }
    output.push_str("\n");

    // Stack trace
    if let Some(stack) = &report.error.stack_trace {
        output.push_str("## Stack Trace\n");
        output.push_str("```\n");
        output.push_str(stack);
        output.push_str("\n```\n\n");
    }

    // Last Actions (Breadcrumbs)
    output.push_str("## Last Actions (Breadcrumbs)\n\n");

    if !report.breadcrumbs.tauri_commands.is_empty() {
        output.push_str("### Tauri Commands\n");
        for (i, cmd) in report
            .breadcrumbs
            .tauri_commands
            .iter()
            .take(10)
            .enumerate()
        {
            let status = if cmd.success { "✓" } else { "✗" };
            output.push_str(&format!(
                "{}. {} **{}** ({}ms) - {}\n",
                i + 1,
                status,
                cmd.command,
                cmd.duration_ms,
                cmd.timestamp
            ));
            if let Some(err) = &cmd.error_message {
                output.push_str(&format!("   Error: {}\n", err));
            }
        }
        output.push_str("\n");
    }

    if !report.breadcrumbs.database_operations.is_empty() {
        output.push_str("### Database Operations\n");
        for (i, op) in report
            .breadcrumbs
            .database_operations
            .iter()
            .take(10)
            .enumerate()
        {
            output.push_str(&format!(
                "{}. {} on **{}** ({}ms)\n",
                i + 1,
                op.operation,
                op.table,
                op.duration_ms
            ));
        }
        output.push_str("\n");
    }

    if !report.breadcrumbs.server_events.is_empty() {
        output.push_str("### Server Events\n");
        for (i, event) in report.breadcrumbs.server_events.iter().take(10).enumerate() {
            output.push_str(&format!(
                "{}. **{}** - {}\n",
                i + 1,
                event.event,
                event.details.as_ref().unwrap_or(&String::new())
            ));
        }
        output.push_str("\n");
    }

    // Application State
    output.push_str("## Application State\n");
    if let Some(active) = &report.state.active_project {
        output.push_str(&format!(
            "- **Active Project**: {} (port {})\n",
            active.name, active.port
        ));
        if active.is_running {
            if let Some(uptime) = active.server_uptime_seconds {
                output.push_str(&format!("  - Server running (uptime: {}s)\n", uptime));
            }
        }
    } else {
        output.push_str("- **Active Project**: None\n");
    }

    if let Some(endpoint) = &report.state.current_endpoint {
        output.push_str(&format!(
            "- **Current Endpoint**: {} {}\n",
            endpoint.method, endpoint.path
        ));
    }

    output.push_str(&format!(
        "- **Developer Mode**: {}\n",
        if report.developer_mode {
            "Enabled"
        } else {
            "Disabled"
        }
    ));
    output.push_str(&format!(
        "- **Total Projects**: {}\n",
        report.state.projects.len()
    ));
    output.push_str(&format!(
        "- **Servers Running**: {}\n",
        report.state.servers.iter().filter(|s| s.is_running).count()
    ));
    output.push_str("\n");

    // Detect Issues
    let issues = detect_issues(report);
    if !issues.is_empty() {
        output.push_str("## Potential Issues Detected\n");
        for issue in issues {
            output.push_str(&format!("- {}\n", issue));
        }
        output.push_str("\n");
    }

    // Diagnostics
    output.push_str("## Diagnostics\n\n");

    output.push_str("### Database\n");
    output.push_str(&format!(
        "- **Size**: project.db = {} bytes, local.db = {} bytes\n",
        format_bytes(report.diagnostics.database.project_db_size_bytes),
        format_bytes(report.diagnostics.database.local_db_size_bytes)
    ));
    output.push_str(&format!(
        "- **Integrity**: {}\n",
        if report.diagnostics.database.integrity_ok {
            "OK"
        } else {
            "FAILED"
        }
    ));
    output.push_str(&format!(
        "- **Lock Status**: {}\n",
        report.diagnostics.database.lock_status
    ));
    if let Some(waiting) = report.diagnostics.database.waiting_operations {
        if waiting > 0 {
            output.push_str(&format!("- **Waiting Operations**: {} ⚠️\n", waiting));
        }
    }
    output.push_str("\n");

    output.push_str("### Filesystem\n");
    output.push_str(&format!(
        "- **Project Directory**: {}\n",
        report.diagnostics.filesystem.project_directory
    ));
    output.push_str(&format!(
        "- **Permissions**: read={}, write={}\n",
        report.diagnostics.filesystem.can_read, report.diagnostics.filesystem.can_write
    ));
    output.push_str(&format!(
        "- **Disk Space**: {} available\n",
        format_bytes(report.diagnostics.filesystem.disk_space_available_bytes)
    ));
    output.push_str("\n");

    output.push_str("### Network\n");
    output.push_str(&format!(
        "- **Ports in Use**: {:?}\n",
        report.diagnostics.network.ports_in_use
    ));
    if !report.diagnostics.network.port_conflicts.is_empty() {
        output.push_str("- **Port Conflicts**:\n");
        for conflict in &report.diagnostics.network.port_conflicts {
            output.push_str(&format!(
                "  - Port {} (project: {})\n",
                conflict.port, conflict.project_id
            ));
        }
    }
    output.push_str("\n");

    // HTTP Activity
    if !report.http_activity.recent_requests.is_empty() {
        output.push_str("## Recent HTTP Activity\n");
        for (i, req) in report
            .http_activity
            .recent_requests
            .iter()
            .take(5)
            .enumerate()
        {
            output.push_str(&format!(
                "{}. {} {} - {} ({}ms)\n",
                i + 1,
                req.method,
                req.path,
                req.status,
                req.duration_ms
            ));
        }
        output.push_str("\n");
    }

    // Recent Logs
    if !report.logs.app_logs.is_empty() {
        output.push_str("## Recent Logs\n");
        for log in report.logs.app_logs.iter().take(10) {
            output.push_str(&format!(
                "[{}] {}: {}\n",
                log.level, log.source, log.message
            ));
        }
        output.push_str("\n");
    }

    // Reproduction Steps
    output.push_str("## Reproduction Steps\n");
    output.push_str("Based on breadcrumbs, the error occurred after:\n");

    let recent_commands: Vec<_> = report.breadcrumbs.tauri_commands.iter().take(3).collect();
    for (i, cmd) in recent_commands.iter().enumerate() {
        output.push_str(&format!("{}. Executed command: {}\n", i + 1, cmd.command));
    }

    if let Some(endpoint) = &report.state.current_endpoint {
        output.push_str(&format!(
            "{}. Viewing endpoint: {} {}\n",
            recent_commands.len() + 1,
            endpoint.method,
            endpoint.path
        ));
    }

    output
}

fn detect_issues(report: &ErrorReport) -> Vec<String> {
    let mut issues = Vec::new();

    // Check for port conflicts
    for conflict in &report.diagnostics.network.port_conflicts {
        issues.push(format!(
            "Port conflict on {}: project {}",
            conflict.port, conflict.project_id
        ));
    }

    // Check for database locks
    if let Some(waiting) = report.diagnostics.database.waiting_operations {
        if waiting > 0 {
            issues.push(format!(
                "Database lock detected: {} operations waiting",
                waiting
            ));
        }
    }

    // Check database integrity
    if !report.diagnostics.database.integrity_ok {
        issues.push("Database integrity check failed".to_string());
    }

    // Check for filesystem permissions
    if !report.diagnostics.filesystem.can_write {
        issues.push("Cannot write to project directory".to_string());
    }

    // Check for low disk space (< 100MB)
    if report.diagnostics.filesystem.disk_space_available_bytes < 100_000_000 {
        issues.push(format!(
            "Low disk space: only {} available",
            format_bytes(report.diagnostics.filesystem.disk_space_available_bytes)
        ));
    }

    // Check for slow operations
    if let Some(perf) = &report.diagnostics.performance {
        for slow_op in &perf.slow_operations {
            if slow_op.duration_ms > 1000 {
                issues.push(format!(
                    "Slow operation: {} took {}ms",
                    slow_op.operation, slow_op.duration_ms
                ));
            }
        }
    }

    // Check for recent command failures
    for cmd in report.breadcrumbs.tauri_commands.iter().take(5) {
        if !cmd.success {
            if let Some(err) = &cmd.error_message {
                issues.push(format!("Recent command failure: {} - {}", cmd.command, err));
            }
        }
    }

    issues
}

fn format_bytes(bytes: u64) -> String {
    const KB: u64 = 1024;
    const MB: u64 = KB * 1024;
    const GB: u64 = MB * 1024;

    if bytes >= GB {
        format!("{:.2} GB", bytes as f64 / GB as f64)
    } else if bytes >= MB {
        format!("{:.2} MB", bytes as f64 / MB as f64)
    } else if bytes >= KB {
        format!("{:.2} KB", bytes as f64 / KB as f64)
    } else {
        format!("{} bytes", bytes)
    }
}
