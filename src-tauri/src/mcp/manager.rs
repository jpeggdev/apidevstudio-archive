//! MCP Server Manager for the GUI application.
//!
//! Manages the MCP HTTP server lifecycle, providing start/stop controls
//! and access to logs and connection information.
//!
//! Security: The MCP server is always bound to localhost (127.0.0.1) only.
//! This prevents unauthorized network access while allowing local AI tools to connect.
//!
//! Security: Log files are restricted to the app's log directory with auto-generated
//! filenames. User-provided paths are not accepted.

use apidevstudio_core::{
    Database, HttpServerHandle, HttpTransportState, LocalDatabase, LogEntry, LoggingMode,
    McpConfig, McpServer,
};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tracing::info;

/// Security: MCP server is always bound to localhost only.
const LOCALHOST: &str = "127.0.0.1";

/// Status of the MCP server
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct McpStatus {
    /// Whether the server is running
    pub is_running: bool,
    /// The port the server is listening on (if running)
    pub port: Option<u16>,
    /// The host the server is bound to (if running)
    pub host: Option<String>,
    /// URL for JSON-RPC requests (if running)
    pub url: Option<String>,
    /// URL for SSE stream (if running)
    pub sse_url: Option<String>,
}

/// Configuration for starting the MCP server (from frontend)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct McpStartConfig {
    /// Port to bind to (default: 3100)
    pub port: Option<u16>,
    /// Host to bind to (default: 127.0.0.1)
    pub host: Option<String>,
    /// Logging mode: "off", "rolling", or "persist"
    pub logging_mode: Option<String>,
}

impl Default for McpStartConfig {
    fn default() -> Self {
        Self {
            port: Some(3100),
            host: Some("127.0.0.1".to_string()),
            logging_mode: Some("rolling".to_string()),
        }
    }
}

/// Running MCP server state
struct RunningMcpServer {
    handle: HttpServerHandle,
    state: Arc<HttpTransportState>,
    config: McpConfig,
}

/// Manages the MCP server lifecycle
pub struct McpManager {
    server: Mutex<Option<RunningMcpServer>>,
    app_handle: AppHandle,
}

impl McpManager {
    pub fn new(app_handle: AppHandle) -> Self {
        Self {
            server: Mutex::new(None),
            app_handle,
        }
    }

    /// Start the MCP server
    ///
    /// Security: The server is always bound to localhost only, regardless of config.
    pub async fn start(
        &self,
        db: &Database,
        local_db: &LocalDatabase,
        config: McpStartConfig,
    ) -> Result<McpStatus, String> {
        // Check if already running
        if self.server.lock().is_some() {
            return Err("MCP server is already running".to_string());
        }

        // Security: Always use localhost, ignore any host in config
        // Security: Log file path is auto-generated, not user-provided
        let mcp_config = McpConfig {
            port: config.port.unwrap_or(3100),
            host: LOCALHOST.to_string(),
            logging: parse_logging_mode(
                &config.logging_mode.unwrap_or_else(|| "rolling".to_string()),
            ),
            buffer_size: 10_000,
            verbose: false,
        };

        info!(
            "Starting MCP server on {}:{} (localhost-only for security)",
            mcp_config.host, mcp_config.port
        );

        let mcp_server = McpServer::new(db.clone(), local_db.clone(), mcp_config.clone());

        // Run the HTTP server and get both the handle and state
        let result = mcp_server
            .run_http()
            .await
            .map_err(|e| format!("Failed to start MCP server: {}", e))?;

        let handle = result.handle;
        let state = result.state;

        let port = handle.addr.port();
        let host = mcp_config.host.clone();

        // Spawn Tauri event forwarding task for real-time log updates
        let mut rx = state.sse_tx.subscribe();
        let app = self.app_handle.clone();
        tokio::spawn(async move {
            loop {
                match rx.recv().await {
                    Ok(event) => {
                        if event.event_type == "log" {
                            let _ = app.emit("mcp-log-entry", &event.data);
                        }
                    }
                    Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => continue,
                    Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
                }
            }
        });

        // Store the running server
        *self.server.lock() = Some(RunningMcpServer {
            handle,
            state,
            config: mcp_config,
        });

        info!("MCP server started on {}:{}", host, port);

        Ok(McpStatus {
            is_running: true,
            port: Some(port),
            host: Some(host.clone()),
            url: Some(format!("http://{}:{}/mcp", host, port)),
            sse_url: Some(format!("http://{}:{}/mcp/sse", host, port)),
        })
    }

    /// Stop the MCP server
    pub fn stop(&self) -> Result<(), String> {
        let mut guard = self.server.lock();
        match guard.take() {
            Some(server) => {
                info!("Stopping MCP server");
                server.handle.shutdown();
                Ok(())
            }
            None => Err("MCP server is not running".to_string()),
        }
    }

    /// Get the current status of the MCP server
    pub fn status(&self) -> McpStatus {
        let guard = self.server.lock();
        match guard.as_ref() {
            Some(server) => {
                let port = server.handle.addr.port();
                let host = server.config.host.clone();

                McpStatus {
                    is_running: true,
                    port: Some(port),
                    host: Some(host.clone()),
                    url: Some(format!("http://{}:{}/mcp", host, port)),
                    sse_url: Some(format!("http://{}:{}/mcp/sse", host, port)),
                }
            }
            None => McpStatus {
                is_running: false,
                port: None,
                host: None,
                url: None,
                sse_url: None,
            },
        }
    }

    /// Get recent log entries
    pub fn get_logs(&self, limit: usize) -> Vec<LogEntry> {
        let guard = self.server.lock();
        match &*guard {
            Some(server) => server.state.logger.recent(limit),
            None => Vec::new(),
        }
    }

    /// Clear all log entries
    pub fn clear_logs(&self) {
        let guard = self.server.lock();
        if let Some(server) = &*guard {
            server.state.logger.clear();
        }
    }

    /// Check if the server is running
    pub fn is_running(&self) -> bool {
        self.server.lock().is_some()
    }
}

/// Parse logging mode from string
fn parse_logging_mode(mode: &str) -> LoggingMode {
    match mode.to_lowercase().as_str() {
        "off" => LoggingMode::Off,
        "persist" => LoggingMode::Persist,
        _ => LoggingMode::Rolling,
    }
}
