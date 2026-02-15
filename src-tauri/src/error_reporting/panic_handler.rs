use apidevstudio_core::error_reporting::*;
use apidevstudio_core::{Database, LocalDatabase};
use std::sync::Arc;

use super::collector::StateCollector;
use super::generator::ReportGenerator;
use super::storage::ReportStorage;
use super::utils::convert_breadcrumbs;

/// Install a custom panic handler that captures panic information and generates error reports
///
/// This function should be called early in the application setup, before any panics can occur.
/// It will replace the default panic handler with one that:
/// 1. Extracts panic information (message, location, thread)
/// 2. Collects application state and breadcrumbs
/// 3. Generates a comprehensive error report
/// 4. Saves the report to disk
/// 5. Logs the panic to stderr for debugging
///
/// # Safety
/// This function should only be called once during application initialization.
/// Calling it multiple times will replace the previous panic handler.
pub fn install_panic_handler(
    db: Arc<Database>,
    local_db: Arc<LocalDatabase>,
    breadcrumb_collector: Arc<BreadcrumbCollector>,
    storage: Arc<ReportStorage>,
) {
    // Clone Arcs to move into the panic hook closure
    let db_clone = Arc::clone(&db);
    let local_db_clone = Arc::clone(&local_db);
    let breadcrumb_collector_clone = Arc::clone(&breadcrumb_collector);
    let storage_clone = Arc::clone(&storage);

    // Take the existing panic hook (so we can call it after our custom handling)
    let default_hook = std::panic::take_hook();

    std::panic::set_hook(Box::new(move |panic_info| {
        // Use defensive error handling - if the panic handler itself panics, it would be catastrophic
        let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            handle_panic(
                panic_info,
                &db_clone,
                &local_db_clone,
                &breadcrumb_collector_clone,
                &storage_clone,
            )
        }));

        if let Err(e) = result {
            eprintln!("ERROR: Panic handler itself panicked: {:?}", e);
            eprintln!("Original panic info: {}", panic_info);
        }

        // Call the default panic hook to preserve standard panic behavior
        // (e.g., printing to stderr, unwinding)
        default_hook(panic_info);
    }));
}

/// Convert BreadcrumbEntry list to Breadcrumbs struct
/// Handle a panic by generating and saving an error report
///
/// This function is called by the panic handler and performs all the work
/// of collecting information and saving the report.
fn handle_panic(
    panic_info: &std::panic::PanicHookInfo,
    db: &Arc<Database>,
    local_db: &Arc<LocalDatabase>,
    breadcrumb_collector: &Arc<BreadcrumbCollector>,
    storage: &Arc<ReportStorage>,
) {
    // Extract panic message
    let panic_message = if let Some(s) = panic_info.payload().downcast_ref::<&str>() {
        s.to_string()
    } else if let Some(s) = panic_info.payload().downcast_ref::<String>() {
        s.clone()
    } else {
        "Unknown panic (no message)".to_string()
    };

    // Extract panic location
    let source_location = panic_info.location().map(|loc| SourceLocation {
        file: loc.file().to_string(),
        line: loc.line(),
        column: Some(loc.column()),
    });

    // Get thread name
    let thread_name = std::thread::current()
        .name()
        .map(|n| n.to_string())
        .unwrap_or_else(|| "unnamed".to_string());

    // Capture backtrace if available
    // Note: Rust's std::backtrace is stable as of Rust 1.65, but capturing requires RUST_BACKTRACE=1
    // For now, just include location info since we don't have a backtrace crate integrated
    let stack_trace = source_location
        .as_ref()
        .map(|loc| format!("at {}:{}:{}", loc.file, loc.line, loc.column.unwrap_or(0)));

    // Check developer mode from app settings
    let developer_mode = db
        .get_settings()
        .ok()
        .map(|settings| settings.developer_mode)
        .unwrap_or(false);

    // Collect application state (without server manager since we're in panic handler)
    let collector = StateCollector::new(Arc::clone(db), Arc::clone(local_db));
    let app_metadata = collector.collect_app_metadata();
    let application_state = collector.collect_application_state(developer_mode);
    let http_activity = collector.collect_http_activity();
    let diagnostics = collector.collect_diagnostics(developer_mode);

    // Get recent breadcrumbs and convert to Breadcrumbs struct
    let breadcrumbs = convert_breadcrumbs(breadcrumb_collector, 50);

    // Create user context (limited info for panics - we don't have access to frontend state)
    let user_context = UserContext {
        current_screen: "unknown".to_string(),
        selected_project_id: None,
        selected_endpoint_id: None,
        last_action: "panic_occurred".to_string(),
        navigation_history: vec![],
    };

    // Create empty logs (we don't have access to log buffers in panic handler)
    let logs = Logs {
        mcp_logs: vec![],
        app_logs: vec![],
        console_logs: None,
    };

    // Create error details
    let error_details = ErrorDetails {
        error_type: "panic".to_string(),
        message: panic_message.clone(),
        stack_trace,
        error_chain: None,
        source_location,
        thread_name: Some(thread_name.clone()),
        command_name: None,
    };

    // Generate error report
    let report = ReportGenerator::generate_panic_report(
        panic_message.clone(),
        breadcrumbs,
        application_state,
        app_metadata,
        user_context,
        http_activity,
        diagnostics,
        logs,
        developer_mode,
    );

    // But actually use the detailed error_details we constructed
    let report = ErrorReport {
        error: error_details,
        ..report
    };

    // Save the report
    match storage.save_report(&report) {
        Ok(report_id) => {
            eprintln!("\n=== PANIC REPORT SAVED ===");
            eprintln!("Report ID: {}", report_id);
            eprintln!("Location: error_reports/{}/", report_id);
            eprintln!("========================\n");
        }
        Err(e) => {
            eprintln!("\n=== FAILED TO SAVE PANIC REPORT ===");
            eprintln!("Error: {}", e);
            eprintln!("Panic: {}", panic_message);
            if let Some(loc) = panic_info.location() {
                eprintln!("Location: {}:{}:{}", loc.file(), loc.line(), loc.column());
            }
            eprintln!("Thread: {}", thread_name);
            eprintln!("====================================\n");
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn test_panic_message_extraction() {
        // Test with &str panic
        let panic_result = std::panic::catch_unwind(|| {
            panic!("Test panic message");
        });

        assert!(panic_result.is_err());
        if let Err(panic_obj) = panic_result {
            if let Some(s) = panic_obj.downcast_ref::<&str>() {
                assert_eq!(*s, "Test panic message");
            } else if let Some(s) = panic_obj.downcast_ref::<String>() {
                assert_eq!(s, "Test panic message");
            }
        }
    }

    #[test]
    fn test_thread_name_capture() {
        let builder = std::thread::Builder::new().name("test-thread".to_string());
        let handle = builder
            .spawn(|| {
                let name = std::thread::current().name().map(|n| n.to_string());
                assert_eq!(name, Some("test-thread".to_string()));
            })
            .unwrap();
        handle.join().unwrap();
    }
}
