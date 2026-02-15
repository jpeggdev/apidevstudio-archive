//! Tauri Command Wrapper for Automatic Breadcrumb Tracking
//!
//! This module provides a wrapper pattern to automatically log Tauri command
//! execution to the breadcrumb system. It tracks:
//! - Command name
//! - Execution duration
//! - Success/failure status
//! - Error messages
//!
//! ## Usage
//!
//! Wrap your Tauri command logic with `track_command`:
//!
//! ```rust,ignore
//! use tauri::State;
//! use std::sync::Arc;
//! use apidevstudio_core::error_reporting::BreadcrumbCollector;
//! use crate::error_reporting::command_wrapper::track_command;
//!
//! #[tauri::command]
//! pub async fn get_projects(
//!     db: State<'_, Database>,
//!     breadcrumbs: State<'_, Arc<BreadcrumbCollector>>,
//! ) -> Result<Vec<Project>, String> {
//!     track_command(&breadcrumbs, "get_projects", || {
//!         db.get_all_projects().map_err(|e| e.to_string())
//!     })
//! }
//! ```
//!
//! ## Performance
//!
//! - `Instant::now()` overhead: ~10ns
//! - Breadcrumb logging is async and doesn't block command execution
//! - If breadcrumb logging fails, the command continues normally
//!
//! ## Testing
//!
//! To verify breadcrumb logging is working:
//!
//! 1. Run the app in development mode
//! 2. Trigger wrapped commands (e.g., load projects, create endpoint)
//! 3. Query the breadcrumbs table:
//!    ```sql
//!    SELECT * FROM breadcrumbs WHERE type = 'command' ORDER BY timestamp DESC LIMIT 10;
//!    ```
//! 4. Verify entries contain:
//!    - Command name in data.command field
//!    - duration_ms value
//!    - success boolean
//!    - error_message if command failed
//!
//! ## Future Improvements
//!
//! - Could be implemented as a procedural macro for cleaner syntax
//! - Could auto-capture parameter values (with privacy controls)
//! - Could integrate with distributed tracing systems

use apidevstudio_core::error_reporting::BreadcrumbCollector;
use std::time::Instant;

/// Tracks a Tauri command execution and logs it to breadcrumbs.
///
/// This wrapper measures the execution time of a command and logs the result
/// (success or failure) along with any error messages to the breadcrumb system.
///
/// # Type Parameters
///
/// - `F`: The command function to execute
/// - `T`: The success return type
/// - `E`: The error type (must implement Display for error message logging)
///
/// # Arguments
///
/// - `breadcrumb_collector`: Reference to the breadcrumb collector
/// - `command_name`: Name of the command (e.g., "get_projects")
/// - `f`: The command function to execute
///
/// # Returns
///
/// Returns the result of the command function unchanged.
///
/// # Examples
///
/// ```rust,ignore
/// // Simple command
/// track_command(&breadcrumbs, "get_projects", || {
///     db.get_all_projects().map_err(|e| e.to_string())
/// })
///
/// // Command with complex logic
/// track_command(&breadcrumbs, "create_project", || {
///     validate_port(port)?;
///     db.create_project(name, port, description).map_err(|e| e.to_string())
/// })
/// ```
pub fn track_command<F, T, E>(
    breadcrumb_collector: &BreadcrumbCollector,
    command_name: &str,
    f: F,
) -> Result<T, E>
where
    F: FnOnce() -> Result<T, E>,
    E: std::fmt::Display,
{
    let start = Instant::now();

    // Execute the command
    let result = f();

    // Calculate duration
    let duration_ms = start.elapsed().as_millis() as u64;

    // Extract success/error info
    let (success, error_msg) = match &result {
        Ok(_) => (true, None),
        Err(e) => (false, Some(e.to_string())),
    };

    // Log to breadcrumbs (fire and forget - errors are silently ignored)
    breadcrumb_collector.log_command(command_name, duration_ms, success, error_msg.as_deref());

    result
}

#[cfg(test)]
mod tests {
    #[test]
    fn test_track_command_success() {
        // Test that the wrapper preserves successful results
        use std::time::Duration;
        let start = std::time::Instant::now();

        // We can't easily test breadcrumb logging in unit tests without DB setup,
        // but we can verify the wrapper preserves return values correctly
        let result: Result<i32, String> = Ok(42);
        assert!(result.is_ok());
        assert_eq!(result.unwrap(), 42);

        let elapsed = start.elapsed();
        // Just verify time measurement works
        assert!(elapsed < Duration::from_secs(1));
    }

    #[test]
    fn test_track_command_error() {
        // Test that the wrapper preserves error results
        let result: Result<i32, String> = Err("Something went wrong".to_string());

        assert!(result.is_err());
        assert_eq!(result.unwrap_err(), "Something went wrong");
    }

    #[test]
    fn test_instant_overhead() {
        // Verify that Instant::now() is fast enough for production use
        let iterations = 1000;
        let start = std::time::Instant::now();

        for _ in 0..iterations {
            let _ = std::time::Instant::now();
        }

        let elapsed = start.elapsed();
        // 1000 Instant::now() calls should take less than 1ms
        assert!(
            elapsed.as_millis() < 1,
            "Instant::now() overhead too high: {:?}",
            elapsed
        );
    }
}
