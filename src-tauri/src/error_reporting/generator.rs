use apidevstudio_core::error_reporting::*;
use chrono::Utc;
use serde_json;
use uuid::Uuid;

use crate::error_reporting::privacy::PrivacyRedactor;

pub struct ReportGenerator;

impl ReportGenerator {
    /// Generate a crash report from an error/exception
    pub fn generate_crash_report(
        error_details: ErrorDetails,
        breadcrumbs: Breadcrumbs,
        state: ApplicationState,
        app: AppMetadata,
        context: UserContext,
        http_activity: HttpActivity,
        diagnostics: SystemDiagnostics,
        logs: Logs,
        developer_mode: bool,
    ) -> ErrorReport {
        let mut report = ErrorReport {
            report_id: Uuid::new_v4().to_string(),
            report_type: ErrorReportType::Crash,
            timestamp: Utc::now().to_rfc3339(),
            developer_mode,
            app,
            context,
            error: error_details,
            state,
            breadcrumbs,
            http_activity,
            diagnostics,
            logs,
        };

        // Apply privacy redaction (unless in developer mode)
        Self::apply_redaction(&mut report);

        report
    }

    /// Generate a manual report from user-submitted feedback
    pub fn generate_manual_report(
        description: String,
        breadcrumbs: Breadcrumbs,
        state: ApplicationState,
        app: AppMetadata,
        context: UserContext,
        http_activity: HttpActivity,
        diagnostics: SystemDiagnostics,
        logs: Logs,
        developer_mode: bool,
    ) -> ErrorReport {
        let error_details = ErrorDetails {
            error_type: "manual_report".to_string(),
            message: description,
            stack_trace: None,
            error_chain: None,
            source_location: None,
            thread_name: None,
            command_name: None,
        };

        let mut report = ErrorReport {
            report_id: Uuid::new_v4().to_string(),
            report_type: ErrorReportType::Manual,
            timestamp: Utc::now().to_rfc3339(),
            developer_mode,
            app,
            context,
            error: error_details,
            state,
            breadcrumbs,
            http_activity,
            diagnostics,
            logs,
        };

        // Apply privacy redaction (unless in developer mode)
        Self::apply_redaction(&mut report);

        report
    }

    /// Generate a panic report from Rust panic
    pub fn generate_panic_report(
        panic_info: String,
        breadcrumbs: Breadcrumbs,
        state: ApplicationState,
        app: AppMetadata,
        context: UserContext,
        http_activity: HttpActivity,
        diagnostics: SystemDiagnostics,
        logs: Logs,
        developer_mode: bool,
    ) -> ErrorReport {
        let error_details = ErrorDetails {
            error_type: "panic".to_string(),
            message: panic_info,
            stack_trace: None, // Rust panic backtraces would go here
            error_chain: None,
            source_location: None,
            thread_name: Some("main".to_string()),
            command_name: None,
        };

        let mut report = ErrorReport {
            report_id: Uuid::new_v4().to_string(),
            report_type: ErrorReportType::Panic,
            timestamp: Utc::now().to_rfc3339(),
            developer_mode,
            app,
            context,
            error: error_details,
            state,
            breadcrumbs,
            http_activity,
            diagnostics,
            logs,
        };

        // Apply privacy redaction (unless in developer mode)
        Self::apply_redaction(&mut report);

        report
    }

    /// Apply privacy redaction to an error report
    fn apply_redaction(report: &mut ErrorReport) {
        // Create redactor based on developer mode
        let redactor = PrivacyRedactor::new(report.developer_mode);

        // Convert to JSON for redaction
        if let Ok(mut json_value) = serde_json::to_value(&report) {
            redactor.redact_error_report(&mut json_value);

            // Convert back to ErrorReport
            if let Ok(redacted_report) = serde_json::from_value::<ErrorReport>(json_value) {
                *report = redacted_report;
            }
        }
    }

    /// Convert ErrorReport to JSON (machine-readable, for AI analysis)
    pub fn to_json(report: &ErrorReport) -> Result<String, serde_json::Error> {
        serde_json::to_string_pretty(report)
    }

    /// Convert ErrorReport to Markdown (human-readable)
    pub fn to_markdown(report: &ErrorReport) -> String {
        let mut md = String::new();

        // Header
        md.push_str("# Error Report\n\n");
        md.push_str(&format!("**Report ID:** `{}`\n", report.report_id));
        md.push_str(&format!("**Type:** {:?}\n", report.report_type));
        md.push_str(&format!("**Timestamp:** {}\n", report.timestamp));
        md.push_str(&format!(
            "**Developer Mode:** {}\n\n",
            report.developer_mode
        ));

        // Error Details
        md.push_str("## Error Details\n\n");
        md.push_str(&format!("**Type:** {}\n", report.error.error_type));
        md.push_str(&format!("**Message:** {}\n\n", report.error.message));

        if let Some(stack) = &report.error.stack_trace {
            md.push_str("**Stack Trace:**\n```\n");
            md.push_str(stack);
            md.push_str("\n```\n\n");
        }

        if let Some(chain) = &report.error.error_chain {
            md.push_str("**Error Chain:**\n");
            for (i, err) in chain.iter().enumerate() {
                md.push_str(&format!("{}. {}\n", i + 1, err));
            }
            md.push_str("\n");
        }

        if let Some(loc) = &report.error.source_location {
            md.push_str(&format!(
                "**Location:** {}:{}{}\n\n",
                loc.file,
                loc.line,
                loc.column.map(|c| format!(":{}", c)).unwrap_or_default()
            ));
        }

        if let Some(cmd) = &report.error.command_name {
            md.push_str(&format!("**Command:** {}\n\n", cmd));
        }

        // App Metadata
        md.push_str("## Application\n\n");
        md.push_str(&format!(
            "**Version:** {} (GUI: {}, CLI: {}, Core: {})\n",
            report.app.version,
            report.app.versions.gui,
            report.app.versions.cli,
            report.app.versions.core
        ));
        md.push_str(&format!("**Build:** {} mode", report.app.build.mode));
        if let Some(hash) = &report.app.build.commit_hash {
            let short_hash = if hash.len() > 7 { &hash[..7] } else { hash };
            md.push_str(&format!(", commit {}", short_hash));
        }
        md.push_str("\n");
        md.push_str(&format!(
            "**Platform:** {} {} ({})\n",
            report.app.platform.os, report.app.platform.os_version, report.app.platform.arch
        ));
        md.push_str(&format!("**Uptime:** {}s\n\n", report.app.uptime_seconds));

        // User Context
        md.push_str("## User Context\n\n");
        md.push_str(&format!(
            "**Current Screen:** {}\n",
            report.context.current_screen
        ));
        if let Some(pid) = &report.context.selected_project_id {
            md.push_str(&format!("**Selected Project:** {}\n", pid));
        }
        if let Some(eid) = &report.context.selected_endpoint_id {
            md.push_str(&format!("**Selected Endpoint:** {}\n", eid));
        }
        md.push_str(&format!(
            "**Last Action:** {}\n",
            report.context.last_action
        ));

        if !report.context.navigation_history.is_empty() {
            md.push_str("\n**Navigation History:**\n");
            for nav in report.context.navigation_history.iter().take(5) {
                md.push_str(&format!("- {} ({})\n", nav.screen, nav.timestamp));
            }
        }
        md.push_str("\n");

        // Application State
        md.push_str("## Application State\n\n");
        md.push_str(&format!(
            "**Projects:** {} total\n",
            report.state.projects.len()
        ));

        if !report.state.projects.is_empty() {
            md.push_str("\n**Project Summary:**\n");
            for proj in &report.state.projects {
                md.push_str(&format!(
                    "- {} (port {}, {} endpoints, {} requests, {})\n",
                    proj.name,
                    proj.port,
                    proj.endpoint_count,
                    proj.request_count,
                    if proj.is_running {
                        "running"
                    } else {
                        "stopped"
                    }
                ));
            }
        }

        if let Some(active) = &report.state.active_project {
            md.push_str(&format!(
                "\n**Active Project:** {} ({})\n",
                active.name, active.id
            ));
            if let Some(uptime) = active.server_uptime_seconds {
                md.push_str(&format!("  - Server uptime: {}s\n", uptime));
            }
        }

        md.push_str("\n**Settings:**\n");
        md.push_str(&format!("- Theme: {}\n", report.state.app_settings.theme));
        md.push_str(&format!(
            "- Default Port: {}\n",
            report.state.app_settings.default_port
        ));
        md.push_str(&format!(
            "- Autostart: {}\n",
            report.state.app_settings.autostart
        ));
        if let Some(tier) = &report.state.app_settings.license_tier {
            md.push_str(&format!("- License: {}\n", tier));
        }
        md.push_str("\n");

        // Breadcrumbs
        md.push_str("## Breadcrumbs\n\n");

        if !report.breadcrumbs.tauri_commands.is_empty() {
            md.push_str(&format!(
                "**Recent Commands ({}):**\n",
                report.breadcrumbs.tauri_commands.len()
            ));
            for cmd in report.breadcrumbs.tauri_commands.iter().take(10) {
                md.push_str(&format!(
                    "- `{}` ({}ms, {}) - {}\n",
                    cmd.command,
                    cmd.duration_ms,
                    if cmd.success { "success" } else { "failed" },
                    cmd.timestamp
                ));
                if let Some(err) = &cmd.error_message {
                    md.push_str(&format!("  Error: {}\n", err));
                }
            }
            md.push_str("\n");
        }

        if !report.breadcrumbs.database_operations.is_empty() {
            md.push_str(&format!(
                "**Database Operations ({}):**\n",
                report.breadcrumbs.database_operations.len()
            ));
            for op in report.breadcrumbs.database_operations.iter().take(10) {
                md.push_str(&format!(
                    "- {} on {} ({}ms",
                    op.operation, op.table, op.duration_ms
                ));
                if let Some(rows) = op.rows_affected {
                    md.push_str(&format!(", {} rows", rows));
                }
                md.push_str(&format!(") - {}\n", op.timestamp));
            }
            md.push_str("\n");
        }

        if !report.breadcrumbs.server_events.is_empty() {
            md.push_str(&format!(
                "**Server Events ({}):**\n",
                report.breadcrumbs.server_events.len()
            ));
            for evt in report.breadcrumbs.server_events.iter().take(10) {
                md.push_str(&format!(
                    "- [{}] {} - {}\n",
                    evt.project_id, evt.event, evt.timestamp
                ));
                if let Some(details) = &evt.details {
                    md.push_str(&format!("  {}\n", details));
                }
            }
            md.push_str("\n");
        }

        if !report.breadcrumbs.endpoint_changes.is_empty() {
            md.push_str(&format!(
                "**Endpoint Changes ({}):**\n",
                report.breadcrumbs.endpoint_changes.len()
            ));
            for change in report.breadcrumbs.endpoint_changes.iter().take(10) {
                md.push_str(&format!(
                    "- {} on {} - {}\n",
                    change.action, change.endpoint_id, change.timestamp
                ));
            }
            md.push_str("\n");
        }

        // HTTP Activity
        if !report.http_activity.recent_requests.is_empty() {
            md.push_str("## HTTP Activity\n\n");
            md.push_str(&format!(
                "**Recent Requests ({}):**\n",
                report.http_activity.recent_requests.len()
            ));
            for req in report.http_activity.recent_requests.iter().take(10) {
                md.push_str(&format!(
                    "- {} {} → {} ({}ms) - {}\n",
                    req.method, req.path, req.status, req.duration_ms, req.timestamp
                ));
            }
            md.push_str("\n");
        }

        // Diagnostics
        md.push_str("## System Diagnostics\n\n");

        md.push_str("**Database:**\n");
        md.push_str(&format!(
            "- Project DB: {} bytes\n",
            report.diagnostics.database.project_db_size_bytes
        ));
        md.push_str(&format!(
            "- Local DB: {} bytes\n",
            report.diagnostics.database.local_db_size_bytes
        ));
        md.push_str(&format!(
            "- Integrity: {}\n",
            if report.diagnostics.database.integrity_ok {
                "OK"
            } else {
                "FAILED"
            }
        ));
        md.push_str(&format!(
            "- Lock Status: {}\n",
            report.diagnostics.database.lock_status
        ));

        md.push_str("\n**Filesystem:**\n");
        md.push_str(&format!(
            "- Project Dir: {}\n",
            report.diagnostics.filesystem.project_directory
        ));
        md.push_str(&format!(
            "- Permissions: read={}, write={}\n",
            report.diagnostics.filesystem.can_read, report.diagnostics.filesystem.can_write
        ));
        md.push_str(&format!(
            "- Disk Space: {} bytes\n",
            report.diagnostics.filesystem.disk_space_available_bytes
        ));

        md.push_str("\n**Network:**\n");
        md.push_str(&format!(
            "- Ports In Use: {:?}\n",
            report.diagnostics.network.ports_in_use
        ));
        if !report.diagnostics.network.port_conflicts.is_empty() {
            md.push_str("- Port Conflicts:\n");
            for conflict in &report.diagnostics.network.port_conflicts {
                md.push_str(&format!(
                    "  - Port {} (project {})\n",
                    conflict.port, conflict.project_id
                ));
            }
        }

        if let Some(perf) = &report.diagnostics.performance {
            md.push_str("\n**Performance:**\n");
            if let Some(mem) = perf.memory_usage_bytes {
                md.push_str(&format!("- Memory: {} bytes\n", mem));
            }
            if let Some(cpu) = perf.cpu_usage_percent {
                md.push_str(&format!("- CPU: {:.1}%\n", cpu));
            }
            if !perf.slow_operations.is_empty() {
                md.push_str("- Slow Operations:\n");
                for op in &perf.slow_operations {
                    md.push_str(&format!(
                        "  - {} ({}ms) - {}\n",
                        op.operation, op.duration_ms, op.timestamp
                    ));
                }
            }
        }

        md.push_str("\n");

        // Logs
        if !report.logs.app_logs.is_empty() {
            md.push_str("## Recent Logs\n\n");
            for log in report.logs.app_logs.iter().take(20) {
                md.push_str(&format!(
                    "[{}] {} - {} ({})\n",
                    log.level, log.source, log.message, log.timestamp
                ));
            }
            md.push_str("\n");
        }

        md.push_str("---\n");
        md.push_str(&format!(
            "*Report generated by API Dev Studio v{}*\n",
            report.app.version
        ));

        md
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn create_test_data() -> (
        AppMetadata,
        UserContext,
        ApplicationState,
        Breadcrumbs,
        HttpActivity,
        SystemDiagnostics,
        Logs,
    ) {
        let app = AppMetadata {
            version: "0.1.0".to_string(),
            versions: Versions {
                gui: "0.1.0".to_string(),
                cli: "0.1.0".to_string(),
                core: "0.1.0".to_string(),
            },
            build: BuildInfo {
                mode: "debug".to_string(),
                commit_hash: Some("abc123def456".to_string()),
                build_date: Some("2026-01-28".to_string()),
            },
            platform: PlatformInfo {
                os: "windows".to_string(),
                os_version: "10.0".to_string(),
                arch: "x86_64".to_string(),
            },
            uptime_seconds: 3600,
            installation_path: "C:\\Program Files\\API Dev Studio".to_string(),
        };

        let context = UserContext {
            current_screen: "project_detail".to_string(),
            selected_project_id: Some("proj-123".to_string()),
            selected_endpoint_id: None,
            last_action: "create_endpoint".to_string(),
            navigation_history: vec![],
        };

        let state = ApplicationState {
            projects: vec![],
            active_project: None,
            current_endpoint: None,
            app_settings: AppSettingsSummary {
                theme: "dark".to_string(),
                default_port: 3001,
                close_to_tray: false,
                minimize_on_start: false,
                autostart: false,
                license_tier: None,
                developer_mode: true,
            },
            servers: vec![],
        };

        let breadcrumbs = Breadcrumbs {
            tauri_commands: vec![],
            database_operations: vec![],
            server_events: vec![],
            endpoint_changes: vec![],
        };

        let http_activity = HttpActivity {
            recent_requests: vec![],
            recent_responses: vec![],
        };

        let diagnostics = SystemDiagnostics {
            database: DatabaseDiagnostics {
                project_db_size_bytes: 1024,
                local_db_size_bytes: 2048,
                table_counts: HashMap::new(),
                integrity_ok: true,
                lock_status: "free".to_string(),
                waiting_operations: None,
            },
            filesystem: FilesystemDiagnostics {
                project_directory: "C:\\Users\\test".to_string(),
                can_read: true,
                can_write: true,
                disk_space_available_bytes: 1000000000,
            },
            network: NetworkDiagnostics {
                ports_in_use: vec![3001],
                port_conflicts: vec![],
            },
            performance: None,
        };

        let logs = Logs {
            mcp_logs: vec![],
            app_logs: vec![],
            console_logs: None,
        };

        (
            app,
            context,
            state,
            breadcrumbs,
            http_activity,
            diagnostics,
            logs,
        )
    }

    #[test]
    fn test_generate_crash_report() {
        let (app, context, state, breadcrumbs, http_activity, diagnostics, logs) =
            create_test_data();

        let error = ErrorDetails {
            error_type: "RuntimeError".to_string(),
            message: "Database connection failed".to_string(),
            stack_trace: Some("at main.rs:42".to_string()),
            error_chain: None,
            source_location: None,
            thread_name: None,
            command_name: Some("get_project".to_string()),
        };

        let report = ReportGenerator::generate_crash_report(
            error,
            breadcrumbs,
            state,
            app,
            context,
            http_activity,
            diagnostics,
            logs,
            true,
        );

        assert!(!report.report_id.is_empty());
        assert!(matches!(report.report_type, ErrorReportType::Crash));
        assert!(report.developer_mode);
        assert_eq!(report.error.error_type, "RuntimeError");
    }

    #[test]
    fn test_generate_manual_report() {
        let (app, context, state, breadcrumbs, http_activity, diagnostics, logs) =
            create_test_data();

        let report = ReportGenerator::generate_manual_report(
            "User reported issue with endpoint creation".to_string(),
            breadcrumbs,
            state,
            app,
            context,
            http_activity,
            diagnostics,
            logs,
            false,
        );

        assert!(!report.report_id.is_empty());
        assert!(matches!(report.report_type, ErrorReportType::Manual));
        assert!(!report.developer_mode);
        assert_eq!(report.error.error_type, "manual_report");
    }

    #[test]
    fn test_to_json() {
        let (app, context, state, breadcrumbs, http_activity, diagnostics, logs) =
            create_test_data();

        let error = ErrorDetails {
            error_type: "TestError".to_string(),
            message: "Test message".to_string(),
            stack_trace: None,
            error_chain: None,
            source_location: None,
            thread_name: None,
            command_name: None,
        };

        let report = ReportGenerator::generate_crash_report(
            error,
            breadcrumbs,
            state,
            app,
            context,
            http_activity,
            diagnostics,
            logs,
            true,
        );

        let json = ReportGenerator::to_json(&report).unwrap();
        assert!(json.contains("TestError"));
        assert!(json.contains("Test message"));
    }

    #[test]
    fn test_to_markdown() {
        let (app, context, state, breadcrumbs, http_activity, diagnostics, logs) =
            create_test_data();

        let error = ErrorDetails {
            error_type: "TestError".to_string(),
            message: "Test message".to_string(),
            stack_trace: Some("at test.rs:10".to_string()),
            error_chain: None,
            source_location: None,
            thread_name: None,
            command_name: None,
        };

        let report = ReportGenerator::generate_crash_report(
            error,
            breadcrumbs,
            state,
            app,
            context,
            http_activity,
            diagnostics,
            logs,
            true,
        );

        let md = ReportGenerator::to_markdown(&report);
        assert!(md.contains("# Error Report"));
        assert!(md.contains("TestError"));
        assert!(md.contains("Test message"));
        assert!(md.contains("at test.rs:10"));
        assert!(md.contains("## Application"));
        assert!(md.contains("## System Diagnostics"));
    }

    #[test]
    fn test_privacy_redaction_applied() {
        let (app, context, state, breadcrumbs, http_activity, diagnostics, logs) =
            create_test_data();

        // Create error with sensitive data
        let error = ErrorDetails {
            error_type: "DatabaseError".to_string(),
            message: "Failed to authenticate user@example.com with token sk_live_abc123def456"
                .to_string(),
            stack_trace: Some(
                "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 at auth.rs:42".to_string(),
            ),
            error_chain: None,
            source_location: None,
            thread_name: None,
            command_name: None,
        };

        // Generate report with developer mode OFF (redaction enabled)
        let report = ReportGenerator::generate_crash_report(
            error,
            breadcrumbs,
            state,
            app,
            context,
            http_activity,
            diagnostics,
            logs,
            false,
        );

        // Convert to JSON to check redaction
        let json = ReportGenerator::to_json(&report).unwrap();

        // Verify sensitive data is redacted
        assert!(json.contains("[EMAIL_REDACTED]"));
        assert!(json.contains("[STRIPE_KEY_REDACTED]"));
        assert!(json.contains("Bearer [REDACTED]"));

        // Verify original sensitive data is NOT present
        assert!(!json.contains("user@example.com"));
        assert!(!json.contains("sk_live_abc123def456"));
        assert!(!json.contains("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"));
    }

    #[test]
    fn test_developer_mode_preserves_data() {
        let (app, context, state, breadcrumbs, http_activity, diagnostics, logs) =
            create_test_data();

        // Create error with sensitive data
        let error = ErrorDetails {
            error_type: "DatabaseError".to_string(),
            message: "Failed to authenticate user@example.com".to_string(),
            stack_trace: None,
            error_chain: None,
            source_location: None,
            thread_name: None,
            command_name: None,
        };

        // Generate report with developer mode ON (redaction disabled)
        let report = ReportGenerator::generate_crash_report(
            error,
            breadcrumbs,
            state,
            app,
            context,
            http_activity,
            diagnostics,
            logs,
            true,
        );

        // Convert to JSON to check data preservation
        let json = ReportGenerator::to_json(&report).unwrap();

        // In developer mode, emails should be preserved
        assert!(json.contains("user@example.com"));
    }
}
