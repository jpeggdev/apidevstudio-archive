//! API Dev Studio - Tauri desktop application backend.
//!
//! Provides the native bridge between the React frontend and the Rust core library,
//! including Tauri commands, system tray, window management, and deep linking.

use std::time::Instant;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, RunEvent, WindowEvent,
};
use tauri_plugin_deep_link::DeepLinkExt;

// Use shared core library for db, models, and import (openapi)
pub use apidevstudio_core::models::*;
pub use apidevstudio_core::{db, import, models, Database, LocalDatabase};

// Local modules specific to the GUI
mod commands;
mod mcp;
mod server;
mod utils;

/// Application start time for uptime tracking
pub struct AppStartTime(Instant);

impl AppStartTime {
    pub fn new() -> Self {
        Self(Instant::now())
    }

    pub fn elapsed_seconds(&self) -> u64 {
        self.0.elapsed().as_secs()
    }
}

#[path = "tunnel/tunnel.rs"]
mod tunnel;

#[path = "error_reporting/error_reporting.rs"]
pub mod error_reporting;

pub use mcp::McpManager;
pub use server::ServerManager;
pub use tunnel::TunnelManager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Set WebKit environment variables for Linux compatibility
    // These must be set BEFORE Tauri/WebKit initializes to prevent white screen issues
    // on certain GPU/driver combinations (especially Nvidia, Wayland, or older systems)
    #[cfg(target_os = "linux")]
    {
        // Force X11 backend (more stable than Wayland on WSL2)
        if std::env::var("GDK_BACKEND").is_err() {
            std::env::set_var("GDK_BACKEND", "x11");
        }
        // Force software rendering to avoid EGL/ZINK/Mesa GPU failures on WSL2
        if std::env::var("LIBGL_ALWAYS_SOFTWARE").is_err() {
            std::env::set_var("LIBGL_ALWAYS_SOFTWARE", "1");
        }
        // Disable GPU compositing which can cause white screens on some systems
        if std::env::var("WEBKIT_DISABLE_COMPOSITING_MODE").is_err() {
            std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1");
        }
        // Disable DMA-BUF renderer which can cause issues with certain GPU drivers
        if std::env::var("WEBKIT_DISABLE_DMABUF_RENDERER").is_err() {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
    }

    // Initialize database early to check license status before building app
    let conn = match apidevstudio_core::db::initialize() {
        Ok(conn) => conn,
        Err(e) => {
            eprintln!("Fatal: Failed to initialize database: {e}");
            std::process::exit(1);
        }
    };
    let database = apidevstudio_core::Database::new(conn);

    // Initialize breadcrumb collector (1000 entries buffer)
    let breadcrumb_collector = std::sync::Arc::new(
        apidevstudio_core::error_reporting::BreadcrumbCollector::new(
            std::sync::Arc::new(database.clone()),
            1000,
        ),
    );

    // Wrap database in Option so we can move it into the setup closure
    let database = std::sync::Arc::new(std::sync::Mutex::new(Some(database)));
    let database_for_setup = database.clone();

    // Clone breadcrumb collector for setup closure
    let breadcrumb_collector_for_setup = breadcrumb_collector.clone();

    // Build app with conditional single-instance plugin
    let mut builder = tauri::Builder::default();

    // Single instance: always enabled to support deep link forwarding.
    // Free users get single-instance enforced; pro users can open multiple windows
    // but deep links still forward to the existing instance.
    builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
        // Focus existing window
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.show();
            let _ = window.set_focus();
        }

        // Forward deep link URLs from the second instance's args
        for arg in &args {
            if arg.starts_with("apidevstudio://") {
                let _ = app.emit("deep-link-received", arg.as_str());
            }
        }
    }));

    let app = builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(
                    tauri_plugin_window_state::StateFlags::SIZE
                        | tauri_plugin_window_state::StateFlags::POSITION
                        | tauri_plugin_window_state::StateFlags::MAXIMIZED
                        | tauri_plugin_window_state::StateFlags::VISIBLE
                        | tauri_plugin_window_state::StateFlags::FULLSCREEN,
                )
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .plugin(tauri_plugin_opener::init())
        .invoke_handler({
            #[cfg(debug_assertions)]
            {
                tauri::generate_handler![
                    // Import commands
                    commands::import::import_openapi_spec,
                    commands::import::parse_openapi_for_preview,
                    commands::import::parse_postman_for_preview,
                    commands::import::import_postman_collection,
                    commands::import::preview_project_archive,
                    commands::import::import_project_archive,
                    commands::import::parse_curl_command,
                    commands::import::import_from_curl,
                    commands::import::parse_json_endpoints_for_preview,
                    commands::import::import_json_endpoints,
                    // Project commands
                    commands::projects::create_project,
                    commands::projects::get_project,
                    commands::projects::get_projects,
                    commands::projects::update_project,
                    commands::projects::delete_project,
                    commands::projects::restore_project,
                    commands::projects::update_project_running_status,
                    commands::projects::duplicate_project,
                    commands::projects::archive_project,
                    commands::projects::unarchive_project,
                    // Endpoint commands
                    commands::endpoints::create_endpoint,
                    commands::endpoints::get_endpoint,
                    commands::endpoints::get_endpoints,
                    commands::endpoints::update_endpoint,
                    commands::endpoints::delete_endpoint,
                    commands::endpoints::restore_endpoint,
                    commands::endpoints::restore_endpoints,
                    commands::endpoints::find_endpoint_by_method_path,
                    // Request commands
                    commands::requests::log_request,
                    commands::requests::get_request,
                    commands::requests::get_requests,
                    commands::requests::star_request,
                    commands::requests::delete_requests,
                    commands::requests::delete_all_requests,
                    // Recording commands
                    commands::recordings::log_recording,
                    commands::recordings::get_recordings,
                    commands::recordings::get_recordings_count,
                    commands::recordings::get_recordings_count_batch,
                    commands::recordings::delete_recording,
                    commands::recordings::delete_recordings,
                    commands::recordings::generate_mock_from_recordings,
                    commands::recordings::get_recording_sessions,
                    commands::recordings::get_session_recordings,
                    commands::recordings::replay_session,
                    // Flow commands
                    commands::flows::create_flow,
                    commands::flows::get_flows,
                    commands::flows::update_flow,
                    commands::flows::delete_flow,
                    commands::flows::activate_flow,
                    commands::flows::deactivate_flow,
                    commands::flows::trigger_flow,
                    commands::flows::get_flow_runs,
                    commands::flows::get_project_flow_runs,
                    commands::flows::clear_project_flow_runs,
                    // Server commands
                    commands::server::start_server,
                    commands::server::stop_server,
                    commands::server::is_server_running,
                    commands::server::check_port_available,
                    commands::server::find_available_port,
                    // Settings commands
                    commands::settings::get_settings,
                    commands::settings::update_settings,
                    commands::settings::set_start_on_boot,
                    commands::settings::get_start_on_boot_status,
                    // Tunnel commands
                    commands::tunnel::detect_tunnel_binaries,
                    commands::tunnel::start_tunnel,
                    commands::tunnel::stop_tunnel,
                    commands::tunnel::get_tunnel_status,
                    commands::tunnel::is_cloudflared_downloaded,
                    commands::tunnel::download_cloudflared,
                    // Export commands
                    commands::export::export_openapi_spec,
                    commands::export::generate_openapi_preview,
                    commands::export::export_project_archive,
                    commands::export::read_text_file,
                    commands::export::write_text_file,
                    commands::export::export_docker_package,
                    // MCP commands
                    commands::mcp::start_mcp_server,
                    commands::mcp::stop_mcp_server,
                    commands::mcp::get_mcp_status,
                    commands::mcp::get_mcp_logs,
                    commands::mcp::clear_mcp_logs,
                    commands::mcp::is_mcp_running,
                    // TLS commands
                    commands::tls::get_certificate_status,
                    commands::tls::generate_certificate,
                    commands::tls::get_certificate_trust_instructions,
                    // License commands
                    commands::license::get_license_info,
                    commands::license::get_machine_id,
                    commands::license::activate_license_by_key,
                    commands::license::activate_license_by_email,
                    commands::license::clear_license,
                    commands::license::check_license_status,
                    // Updater commands
                    commands::updater::check_for_updates,
                    commands::updater::download_update,
                    commands::updater::install_update,
                    // Error reporting commands
                    commands::error_reporting::list_error_reports,
                    commands::error_reporting::get_error_report_content,
                    commands::error_reporting::delete_error_report,
                    commands::error_reporting::delete_all_error_reports,
                    commands::error_reporting::mark_error_report_submitted,
                    commands::error_reporting::report_javascript_error,
                    // Environment commands
                    commands::environments::create_environment,
                    commands::environments::get_environments,
                    commands::environments::get_active_environment,
                    commands::environments::update_environment,
                    commands::environments::set_active_environment,
                    commands::environments::delete_environment,
                    commands::environments::duplicate_environment,
                    // Contract validation commands
                    commands::contract::validate_request_against_contract,
                    commands::contract::validate_endpoint_contract,
                    commands::contract::get_contract_status,
                    commands::contract::set_contract_spec,
                    commands::contract::import_contract_from_url,
                    commands::contract::check_contract_drift,
                    // Registry commands
                    commands::registry::import_from_registry,
                    commands::registry::report_registry_import,
                ]
            }
            #[cfg(not(debug_assertions))]
            {
                tauri::generate_handler![
                    // Import commands
                    commands::import::import_openapi_spec,
                    commands::import::parse_openapi_for_preview,
                    commands::import::parse_postman_for_preview,
                    commands::import::import_postman_collection,
                    commands::import::preview_project_archive,
                    commands::import::import_project_archive,
                    commands::import::parse_curl_command,
                    commands::import::import_from_curl,
                    commands::import::parse_json_endpoints_for_preview,
                    commands::import::import_json_endpoints,
                    // Project commands
                    commands::projects::create_project,
                    commands::projects::get_project,
                    commands::projects::get_projects,
                    commands::projects::update_project,
                    commands::projects::delete_project,
                    commands::projects::restore_project,
                    commands::projects::update_project_running_status,
                    commands::projects::duplicate_project,
                    commands::projects::archive_project,
                    commands::projects::unarchive_project,
                    // Endpoint commands
                    commands::endpoints::create_endpoint,
                    commands::endpoints::get_endpoint,
                    commands::endpoints::get_endpoints,
                    commands::endpoints::update_endpoint,
                    commands::endpoints::delete_endpoint,
                    commands::endpoints::restore_endpoint,
                    commands::endpoints::restore_endpoints,
                    commands::endpoints::find_endpoint_by_method_path,
                    // Request commands
                    commands::requests::log_request,
                    commands::requests::get_request,
                    commands::requests::get_requests,
                    commands::requests::star_request,
                    commands::requests::delete_requests,
                    commands::requests::delete_all_requests,
                    // Recording commands
                    commands::recordings::log_recording,
                    commands::recordings::get_recordings,
                    commands::recordings::get_recordings_count,
                    commands::recordings::get_recordings_count_batch,
                    commands::recordings::delete_recording,
                    commands::recordings::delete_recordings,
                    commands::recordings::generate_mock_from_recordings,
                    commands::recordings::get_recording_sessions,
                    commands::recordings::get_session_recordings,
                    commands::recordings::replay_session,
                    // Flow commands
                    commands::flows::create_flow,
                    commands::flows::get_flows,
                    commands::flows::update_flow,
                    commands::flows::delete_flow,
                    commands::flows::activate_flow,
                    commands::flows::deactivate_flow,
                    commands::flows::trigger_flow,
                    commands::flows::get_flow_runs,
                    commands::flows::get_project_flow_runs,
                    commands::flows::clear_project_flow_runs,
                    // Server commands
                    commands::server::start_server,
                    commands::server::stop_server,
                    commands::server::is_server_running,
                    commands::server::check_port_available,
                    commands::server::find_available_port,
                    // Settings commands
                    commands::settings::get_settings,
                    commands::settings::update_settings,
                    commands::settings::set_start_on_boot,
                    commands::settings::get_start_on_boot_status,
                    // Tunnel commands
                    commands::tunnel::detect_tunnel_binaries,
                    commands::tunnel::start_tunnel,
                    commands::tunnel::stop_tunnel,
                    commands::tunnel::get_tunnel_status,
                    commands::tunnel::is_cloudflared_downloaded,
                    commands::tunnel::download_cloudflared,
                    // Export commands
                    commands::export::export_openapi_spec,
                    commands::export::generate_openapi_preview,
                    commands::export::export_project_archive,
                    commands::export::read_text_file,
                    commands::export::write_text_file,
                    commands::export::export_docker_package,
                    // MCP commands
                    commands::mcp::start_mcp_server,
                    commands::mcp::stop_mcp_server,
                    commands::mcp::get_mcp_status,
                    commands::mcp::get_mcp_logs,
                    commands::mcp::clear_mcp_logs,
                    commands::mcp::is_mcp_running,
                    // TLS commands
                    commands::tls::get_certificate_status,
                    commands::tls::generate_certificate,
                    commands::tls::get_certificate_trust_instructions,
                    // License commands
                    commands::license::get_license_info,
                    commands::license::get_machine_id,
                    commands::license::activate_license_by_key,
                    commands::license::activate_license_by_email,
                    commands::license::check_license_status,
                    // Updater commands
                    commands::updater::check_for_updates,
                    commands::updater::download_update,
                    commands::updater::install_update,
                    // Error reporting commands
                    commands::error_reporting::list_error_reports,
                    commands::error_reporting::get_error_report_content,
                    commands::error_reporting::delete_error_report,
                    commands::error_reporting::delete_all_error_reports,
                    commands::error_reporting::mark_error_report_submitted,
                    commands::error_reporting::report_javascript_error,
                    // Environment commands
                    commands::environments::create_environment,
                    commands::environments::get_environments,
                    commands::environments::get_active_environment,
                    commands::environments::update_environment,
                    commands::environments::set_active_environment,
                    commands::environments::delete_environment,
                    commands::environments::duplicate_environment,
                    // Contract validation commands
                    commands::contract::validate_request_against_contract,
                    commands::contract::validate_endpoint_contract,
                    commands::contract::get_contract_status,
                    commands::contract::set_contract_spec,
                    commands::contract::import_contract_from_url,
                    commands::contract::check_contract_drift,
                    // Registry commands
                    commands::registry::import_from_registry,
                    commands::registry::report_registry_import,
                ]
            }
        })
        .setup(move |app| {
            // Track app start time for error reporting
            app.manage(AppStartTime::new());

            // Use the pre-initialized database (we checked license before building)
            let database = database_for_setup
                .lock()
                .map_err(|e| format!("Database lock poisoned: {e}"))?
                .take()
                .ok_or("Database already taken")?;
            app.manage(database);

            // Initialize local database (local.db - sensitive data, gitignored)
            let local_conn = apidevstudio_core::db::initialize_local()?;
            let local_database = apidevstudio_core::LocalDatabase::new(local_conn);
            app.manage(local_database);

            // Initialize server manager
            let server_manager = ServerManager::new();
            app.manage(server_manager);

            // Initialize tunnel manager
            let tunnel_manager = TunnelManager::new();
            app.manage(tunnel_manager);

            // Initialize MCP manager with app handle for real-time event forwarding
            let mcp_manager = McpManager::new(app.handle().clone());
            app.manage(mcp_manager);

            // Add breadcrumb collector to app state
            app.manage(breadcrumb_collector_for_setup);

            // Initialize error report storage
            let db = app.state::<Database>();
            let local_db = app.state::<LocalDatabase>();
            let breadcrumb_collector = app
                .state::<std::sync::Arc<apidevstudio_core::error_reporting::BreadcrumbCollector>>();
            let db_path = apidevstudio_core::db::get_db_path()?;
            let app_data_dir = db_path
                .parent()
                .ok_or("Failed to get app data directory")?
                .to_path_buf();
            let report_storage = error_reporting::ReportStorage::new(
                std::sync::Arc::new(db.inner().clone()),
                app_data_dir.clone(),
            )?;
            app.manage(report_storage);

            // Install panic handler for automatic crash reporting
            // This must be done after all state is initialized but before any user code runs
            // We need to create a separate Arc-wrapped ReportStorage for the panic handler
            let panic_report_storage = std::sync::Arc::new(error_reporting::ReportStorage::new(
                std::sync::Arc::new(db.inner().clone()),
                app_data_dir,
            )?);
            error_reporting::install_panic_handler(
                std::sync::Arc::new(db.inner().clone()),
                std::sync::Arc::new(local_db.inner().clone()),
                breadcrumb_collector.inner().clone(),
                panic_report_storage,
            );

            // Reset all project running statuses on startup
            let db = app.state::<Database>();
            let _ = db.reset_all_running_status();

            // Set up system tray
            let show_item = MenuItem::with_id(app, "show", "Show Window", true, None::<&str>)?;
            let hide_item = MenuItem::with_id(app, "hide", "Hide Window", true, None::<&str>)?;
            let separator = MenuItem::with_id(app, "sep", "─────────────", false, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

            let menu = Menu::with_items(app, &[&show_item, &hide_item, &separator, &quit_item])?;

            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .show_menu_on_left_click(false)
                .tooltip("API Dev Studio")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "hide" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.hide();
                        }
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                })
                .build(app)?;

            // Deep link handler
            #[cfg(desktop)]
            {
                // Handle URLs received while the app is running
                let handle = app.handle().clone();
                app.deep_link().on_open_url(move |event| {
                    let urls = event.urls();
                    if let Some(url) = urls.first() {
                        let _ = handle.emit("deep-link-received", url.as_str());
                    }
                });

                // Handle the URL that launched the app (cold start via deep link)
                if let Ok(Some(urls)) = app.deep_link().get_current() {
                    if let Some(url) = urls.first() {
                        let _ = app.emit("deep-link-received", url.as_str());
                    }
                }
            }

            // Check if we should start minimized
            if let Ok(settings) = db.get_settings() {
                if settings.minimize_on_start {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.hide();
                    }
                }
            }

            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        // Filter out harmless warnings/errors
                        .filter(|metadata| {
                            // Suppress tao event loop warnings
                            if metadata.target().starts_with("tao::platform_impl") {
                                return false;
                            }
                            // Suppress updater errors (expected when update server is unreachable)
                            if metadata.target().starts_with("tauri_plugin_updater") {
                                return false;
                            }
                            true
                        })
                        .build(),
                )?;
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // Check if close_to_tray is enabled
                let app = window.app_handle();
                if let Some(db) = app.try_state::<Database>() {
                    if let Ok(settings) = db.get_settings() {
                        if settings.close_to_tray {
                            // Prevent the window from being destroyed
                            api.prevent_close();
                            // Hide the window instead
                            let _ = window.hide();
                            return;
                        }
                    }
                }
            }
        })
        .build(tauri::generate_context!())
        .unwrap_or_else(|e| {
            eprintln!("Fatal: Failed to build Tauri application: {e}");
            std::process::exit(1);
        });

    // Run the app with custom event handling for graceful shutdown
    app.run(|app_handle, event| {
        match event {
            RunEvent::ExitRequested { .. } | RunEvent::Exit => {
                // Gracefully stop all servers before exit
                if let Some(server_manager) = app_handle.try_state::<ServerManager>() {
                    let _ = server_manager.stop_all();
                }

                // Stop all tunnels before exit
                if let Some(tunnel_manager) = app_handle.try_state::<TunnelManager>() {
                    tunnel_manager.stop_all();
                }

                // Stop MCP server before exit
                if let Some(mcp_manager) = app_handle.try_state::<McpManager>() {
                    let _ = mcp_manager.stop();
                }

                // Reset running status in database
                if let Some(db) = app_handle.try_state::<Database>() {
                    let _ = db.reset_all_running_status();
                }
            }
            _ => {}
        }
    });
}
