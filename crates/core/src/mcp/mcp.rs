//! MCP Server
//!
//! Model Context Protocol server for AI agent integration.
//!
//! Security: The MCP server only supports HTTP transport and is restricted to localhost.
//! This prevents unauthorized network access while allowing local AI tools to connect.

pub mod logging;
pub mod protocol;
pub mod tools;

#[path = "handlers/handlers.rs"]
pub mod handlers;

#[path = "transport/transport.rs"]
pub mod transport;

use crate::utils::Pipe;
use crate::{Database, LocalDatabase};
use logging::McpLogger;
use protocol::{
    CallToolParams, InitializeParams, InitializeResult, JsonRpcError, JsonRpcRequest,
    JsonRpcResponse, ListToolsResult, ServerCapabilities, ServerInfo, ToolsCapability,
};
use std::sync::Arc;
use tools::{ToolContext, ToolRegistry};
use transport::{HttpServerHandle, HttpTransport, HttpTransportConfig, HttpTransportState};

/// MCP Server configuration
#[derive(Debug, Clone)]
pub struct McpConfig {
    /// Port for HTTP transport (default: 3100)
    pub port: u16,
    /// Host to bind to (default: 127.0.0.1)
    pub host: String,
    /// Logging mode
    pub logging: LoggingMode,
    /// Size of the rolling log buffer (default: 10000)
    pub buffer_size: usize,
    /// Enable verbose output to stderr
    pub verbose: bool,
}

impl Default for McpConfig {
    fn default() -> Self {
        Self {
            port: 3100,
            host: "127.0.0.1".to_string(),
            logging: LoggingMode::Rolling,
            buffer_size: 10_000,
            verbose: false,
        }
    }
}

/// Logging mode for the MCP server
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LoggingMode {
    /// No logging
    Off,
    /// Rolling buffer in memory
    Rolling,
    /// Persist to file
    Persist,
}

/// The MCP Server
pub struct McpServer {
    db: Database,
    local_db: LocalDatabase,
    config: McpConfig,
    #[allow(dead_code)] // Used in tests and for potential stdio mode
    registry: ToolRegistry,
}

/// Result of running the HTTP server
pub struct HttpRunResult {
    /// Handle to control the server
    pub handle: HttpServerHandle,
    /// Shared state (for accessing logs, connections, etc.)
    pub state: Arc<HttpTransportState>,
}

impl McpServer {
    /// Create a new MCP server
    ///
    /// The LocalDatabase is used for request/recording operations (stores sensitive data).
    pub fn new(db: Database, local_db: LocalDatabase, config: McpConfig) -> Self {
        let mut registry = ToolRegistry::new();
        handlers::register_all_tools(&mut registry);

        Self {
            db,
            local_db,
            config,
            registry,
        }
    }

    /// Run the server in HTTP mode
    ///
    /// Security: The server is bound to localhost only (validated in HttpTransportConfig).
    /// Security: Log files are restricted to the app's log directory with auto-generated filenames.
    ///
    /// Returns both the handle (for shutdown) and the state (for log access).
    pub async fn run_http(&self) -> Result<HttpRunResult, Box<dyn std::error::Error>> {
        // Determine log file path - only set when in Persist mode
        // Security: Log path is auto-generated, not user-provided
        let log_file = if self.config.logging == LoggingMode::Persist {
            Some(logging::get_secure_log_path()?)
        } else {
            None
        };

        // Create logger
        let logger = McpLogger::new(self.config.logging, self.config.buffer_size, log_file)?;

        // Create tool context
        let ctx = Arc::new(ToolContext {
            db: self.db.clone(),
            local_db: self.local_db.clone(),
        });

        // Create a new registry (we need to own it for the HTTP transport)
        let mut registry = ToolRegistry::new();
        handlers::register_all_tools(&mut registry);

        // Create HTTP transport config
        let transport_config = HttpTransportConfig {
            host: self.config.host.clone(),
            port: self.config.port,
            verbose: self.config.verbose,
        };

        // Create and start HTTP transport
        let transport = HttpTransport::new(ctx, registry, logger, transport_config);

        // Get the state before starting (for sharing with caller)
        let state = transport.state();

        if self.config.verbose {
            eprintln!(
                "[MCP] Starting HTTP server on {}:{}",
                self.config.host, self.config.port
            );
        }

        let handle = transport.start().await.map_err(|e| {
            Box::new(std::io::Error::new(
                std::io::ErrorKind::Other,
                e.to_string(),
            )) as Box<dyn std::error::Error>
        })?;

        if self.config.verbose {
            eprintln!("[MCP] HTTP server listening on {}", handle.addr);
            eprintln!("[MCP] POST {}/mcp for JSON-RPC requests", handle.addr);
            eprintln!(
                "[MCP] GET {}/mcp/sse for real-time log streaming",
                handle.addr
            );
        }

        Ok(HttpRunResult { handle, state })
    }

    /// Handle a single JSON-RPC message
    #[allow(dead_code)] // Used in tests and for potential stdio mode
    async fn handle_message(&self, ctx: &Arc<ToolContext>, message: &str) -> String {
        // Parse the request
        let request = match JsonRpcRequest::parse(message) {
            Ok(req) => req,
            Err(e) => {
                // Parse error - we don't have a valid request ID, so use null per JSON-RPC spec
                return JsonRpcResponse::error(Some(serde_json::Value::Null), e).to_json();
            }
        };

        // Handle notifications (no response expected)
        if request.is_notification() {
            let _ = self.dispatch_method(ctx, &request).await;
            return String::new(); // No response for notifications
        }

        // Handle the method
        let result = self.dispatch_method(ctx, &request).await;

        match result {
            Ok(value) => JsonRpcResponse::success(request.id.clone(), value).to_json(),
            Err(e) => JsonRpcResponse::error(request.id.clone(), e).to_json(),
        }
    }

    /// Dispatch a method call to the appropriate handler
    #[allow(dead_code)] // Used in tests and for potential stdio mode
    async fn dispatch_method(
        &self,
        ctx: &Arc<ToolContext>,
        request: &JsonRpcRequest,
    ) -> Result<serde_json::Value, JsonRpcError> {
        match request.method.as_str() {
            // MCP lifecycle methods
            "initialize" => self.handle_initialize(request),
            "initialized" => Ok(serde_json::Value::Null),
            "ping" => Ok(serde_json::json!({})),

            // Tool methods
            "tools/list" => self.handle_tools_list(),
            "tools/call" => self.handle_tools_call(ctx, request).await,

            // Unknown method
            other => Err(JsonRpcError::method_not_found(other)),
        }
    }

    #[allow(dead_code)] // Used in tests and for potential stdio mode
    fn handle_initialize(
        &self,
        request: &JsonRpcRequest,
    ) -> Result<serde_json::Value, JsonRpcError> {
        // Parse client info (optional, just for logging)
        if let Some(params) = &request.params {
            if let Ok(init_params) = serde_json::from_value::<InitializeParams>(params.clone()) {
                if self.config.verbose {
                    eprintln!(
                        "[MCP] Client: {} v{}",
                        init_params.client_info.name, init_params.client_info.version
                    );
                }
            }
        }

        let result = InitializeResult {
            protocol_version: "2024-11-05".to_string(),
            capabilities: ServerCapabilities {
                tools: Some(ToolsCapability {
                    list_changed: false,
                }),
            },
            server_info: ServerInfo {
                name: "API Dev Studio".to_string(),
                version: env!("CARGO_PKG_VERSION").to_string(),
            },
        };

        serde_json::to_value(result).map_err(|e| JsonRpcError::internal_error(e.to_string()))
    }

    #[allow(dead_code)] // Used in tests and for potential stdio mode
    fn handle_tools_list(&self) -> Result<serde_json::Value, JsonRpcError> {
        let tools: Vec<_> = self.registry.list().into_iter().cloned().collect();
        let result = ListToolsResult { tools };
        serde_json::to_value(result).map_err(|e| JsonRpcError::internal_error(e.to_string()))
    }

    #[allow(dead_code)] // Used in tests and for potential stdio mode
    async fn handle_tools_call(
        &self,
        ctx: &Arc<ToolContext>,
        request: &JsonRpcRequest,
    ) -> Result<serde_json::Value, JsonRpcError> {
        let params: CallToolParams = request
            .params
            .clone()
            .ok_or_else(|| JsonRpcError::invalid_params("Missing params"))?
            .pipe(serde_json::from_value)
            .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

        let result = self
            .registry
            .dispatch(ctx.clone(), &params.name, params.arguments)
            .await?;

        serde_json::to_value(result).map_err(|e| JsonRpcError::internal_error(e.to_string()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{initialize_in_memory, initialize_local_in_memory};

    fn create_test_server() -> McpServer {
        let conn = initialize_in_memory().expect("Failed to create test db");
        let db = Database::new(conn);
        let local_conn = initialize_local_in_memory().expect("Failed to create test local db");
        let local_db = LocalDatabase::new(local_conn);
        McpServer::new(db, local_db, McpConfig::default())
    }

    #[tokio::test]
    async fn test_initialize() {
        let server = create_test_server();
        let ctx = Arc::new(ToolContext {
            db: server.db.clone(),
            local_db: server.local_db.clone(),
        });

        let request = JsonRpcRequest::new(
            1,
            "initialize",
            Some(serde_json::json!({
                "protocolVersion": "2024-11-05",
                "capabilities": {},
                "clientInfo": {
                    "name": "test",
                    "version": "1.0"
                }
            })),
        );

        let result = server.dispatch_method(&ctx, &request).await;
        assert!(result.is_ok());

        let value = result.unwrap();
        assert_eq!(value["protocolVersion"], "2024-11-05");
        assert_eq!(value["serverInfo"]["name"], "API Dev Studio");
    }

    #[tokio::test]
    async fn test_tools_list() {
        let server = create_test_server();
        let ctx = Arc::new(ToolContext {
            db: server.db.clone(),
            local_db: server.local_db.clone(),
        });

        let request = JsonRpcRequest::new(1, "tools/list", None);
        let result = server.dispatch_method(&ctx, &request).await;
        assert!(result.is_ok());

        let value = result.unwrap();
        let tools = value["tools"].as_array().unwrap();
        assert!(!tools.is_empty());

        // Check that expected tools are registered
        let tool_names: Vec<&str> = tools.iter().map(|t| t["name"].as_str().unwrap()).collect();

        assert!(tool_names.contains(&"list_projects"));
        assert!(tool_names.contains(&"create_endpoint"));
        assert!(tool_names.contains(&"list_requests"));
    }

    #[tokio::test]
    async fn test_tools_call_list_projects() {
        let server = create_test_server();
        let ctx = Arc::new(ToolContext {
            db: server.db.clone(),
            local_db: server.local_db.clone(),
        });

        let request = JsonRpcRequest::new(
            1,
            "tools/call",
            Some(serde_json::json!({
                "name": "list_projects",
                "arguments": {}
            })),
        );

        let result = server.dispatch_method(&ctx, &request).await;
        assert!(result.is_ok());
    }

    #[tokio::test]
    async fn test_unknown_method() {
        let server = create_test_server();
        let ctx = Arc::new(ToolContext {
            db: server.db.clone(),
            local_db: server.local_db.clone(),
        });

        let request = JsonRpcRequest::new(1, "unknown/method", None);
        let result = server.dispatch_method(&ctx, &request).await;
        assert!(result.is_err());

        let err = result.unwrap_err();
        assert_eq!(err.code, -32601);
    }
}
