//! HTTP/SSE Transport for MCP Server
//!
//! Provides HTTP transport for the MCP server with:
//! - POST /mcp for JSON-RPC requests (direct or via SSE session)
//! - GET /mcp/sse for Server-Sent Events stream (MCP SSE transport)
//! - Connection tracking

use crate::mcp::logging::{LogEntry, McpLogger};
use crate::mcp::protocol::{
    CallToolParams, InitializeParams, InitializeResult, JsonRpcError, JsonRpcRequest,
    JsonRpcResponse, ListToolsResult, ServerCapabilities, ServerInfo, ToolsCapability,
};
use crate::mcp::tools::{ToolContext, ToolRegistry};
use crate::utils::Pipe;
use axum::{
    extract::{Query, State},
    http::{HeaderMap, HeaderName, HeaderValue, StatusCode},
    response::{IntoResponse, Response, Sse},
    routing::{get, post},
    Json, Router,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::convert::Infallible;
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::sync::{broadcast, mpsc, oneshot, RwLock};
// NOTE: CORS intentionally not used - MCP server is for non-browser clients only
// (Claude Code, Claude Desktop, etc.). Non-browser clients ignore CORS headers.

/// Timeout in seconds for considering SSE connections stale
const SSE_STALE_TIMEOUT_SECONDS: i64 = 60;

/// Connection information for tracking HTTP clients
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConnectionInfo {
    /// Unique client identifier
    pub client_id: String,
    /// When the client first connected
    pub connected_at: DateTime<Utc>,
    /// Number of requests made
    pub request_count: u64,
    /// Last request timestamp
    pub last_request: DateTime<Utc>,
    /// Client IP address (if available)
    pub remote_addr: Option<String>,
    /// User-Agent header (if provided)
    pub user_agent: Option<String>,
}

impl ConnectionInfo {
    pub fn new(client_id: String, remote_addr: Option<String>, user_agent: Option<String>) -> Self {
        let now = Utc::now();
        Self {
            client_id,
            connected_at: now,
            request_count: 0,
            last_request: now,
            remote_addr,
            user_agent,
        }
    }

    pub fn record_request(&mut self) {
        self.request_count += 1;
        self.last_request = Utc::now();
    }
}

/// Shared state for the HTTP transport
pub struct HttpTransportState {
    /// Tool context (contains database)
    pub ctx: Arc<ToolContext>,
    /// Tool registry
    pub registry: Arc<ToolRegistry>,
    /// Logger
    pub logger: McpLogger,
    /// Active connections
    pub connections: RwLock<HashMap<String, ConnectionInfo>>,
    /// Active MCP sessions (session_id -> client_id)
    pub sessions: RwLock<HashMap<String, String>>,
    /// SSE broadcast channel (for log events)
    pub sse_tx: broadcast::Sender<SseEvent>,
    /// Per-SSE-connection response channels (session_id -> sender)
    pub sse_response_senders: RwLock<HashMap<String, mpsc::Sender<String>>>,
    /// Server configuration
    pub config: HttpTransportConfig,
}

/// Configuration for HTTP transport
#[derive(Debug, Clone)]
pub struct HttpTransportConfig {
    pub host: String,
    pub port: u16,
    pub verbose: bool,
}

/// Minimum valid port number (non-privileged ports start at 1024)
const PORT_MIN: u16 = 1024;

/// Maximum valid port number
const PORT_MAX: u16 = 65535;

impl HttpTransportConfig {
    /// Validate the configuration, ensuring security requirements are met.
    ///
    /// Security:
    /// - Enforces localhost-only binding to prevent network exposure.
    ///   Only 127.0.0.1 and localhost are allowed.
    /// - Enforces non-privileged ports (1024-65535) only.
    pub fn validate(&self) -> Result<(), HttpTransportError> {
        // Security: Only allow localhost binding
        if !is_localhost(&self.host) {
            return Err(HttpTransportError::ConfigError(format!(
                "MCP server can only bind to localhost (127.0.0.1 or localhost), got: {}. \
                 This restriction prevents unauthorized network access.",
                self.host
            )));
        }

        // Security: Only allow non-privileged ports
        if self.port < PORT_MIN {
            return Err(HttpTransportError::ConfigError(format!(
                "Port {} is in the privileged range (0-1023). Please use a port between {} and {}.",
                self.port, PORT_MIN, PORT_MAX
            )));
        }

        Ok(())
    }
}

/// Check if a host string is localhost.
/// Returns true for 127.0.0.1, localhost, ::1, and [::1].
fn is_localhost(host: &str) -> bool {
    let host_lower = host.to_lowercase();
    host_lower == "127.0.0.1"
        || host_lower == "localhost"
        || host_lower == "::1"
        || host_lower == "[::1]"
}

/// Events sent via SSE
#[derive(Debug, Clone, Serialize)]
pub struct SseEvent {
    pub event_type: String,
    pub data: Value,
}

impl HttpTransportState {
    pub fn new(
        ctx: Arc<ToolContext>,
        registry: ToolRegistry,
        logger: McpLogger,
        config: HttpTransportConfig,
    ) -> Self {
        let (sse_tx, _) = broadcast::channel(100);

        Self {
            ctx,
            registry: Arc::new(registry),
            logger,
            connections: RwLock::new(HashMap::new()),
            sessions: RwLock::new(HashMap::new()),
            sse_tx,
            sse_response_senders: RwLock::new(HashMap::new()),
            config,
        }
    }

    /// Register a new session
    pub async fn register_session(&self, session_id: &str, client_id: &str) {
        let mut sessions = self.sessions.write().await;
        sessions.insert(session_id.to_string(), client_id.to_string());
    }

    /// Validate a session ID exists
    pub async fn validate_session(&self, session_id: &str) -> bool {
        let sessions = self.sessions.read().await;
        sessions.contains_key(session_id)
    }

    /// Register or update a connection
    pub async fn register_connection(
        &self,
        client_id: &str,
        remote_addr: Option<String>,
        user_agent: Option<String>,
    ) {
        let mut connections = self.connections.write().await;
        connections
            .entry(client_id.to_string())
            .or_insert_with(|| ConnectionInfo::new(client_id.to_string(), remote_addr, user_agent));
    }

    /// Record a request for a connection
    pub async fn record_request(&self, client_id: &str) {
        let mut connections = self.connections.write().await;
        if let Some(conn) = connections.get_mut(client_id) {
            conn.record_request();
        }
    }

    /// Get all active connections, removing stale ones
    ///
    /// Connections are considered stale if they haven't made a request
    /// within SSE_STALE_TIMEOUT_SECONDS.
    pub async fn get_connections(&self) -> Vec<ConnectionInfo> {
        let mut connections = self.connections.write().await;
        let now = Utc::now();

        // Remove stale connections
        connections.retain(|_, conn| {
            let elapsed = now.signed_duration_since(conn.last_request);
            elapsed.num_seconds() < SSE_STALE_TIMEOUT_SECONDS
        });

        connections.values().cloned().collect()
    }

    /// Remove a specific connection
    pub async fn remove_connection(&self, client_id: &str) {
        let mut connections = self.connections.write().await;
        connections.remove(client_id);

        // Also remove any sessions associated with this client
        let mut sessions = self.sessions.write().await;
        sessions.retain(|_, cid| cid != client_id);
    }

    /// Get client ID from session ID
    pub async fn get_client_for_session(&self, session_id: &str) -> Option<String> {
        let sessions = self.sessions.read().await;
        sessions.get(session_id).cloned()
    }

    /// Register an SSE response channel for a session
    pub async fn register_sse_sender(&self, session_id: &str, sender: mpsc::Sender<String>) {
        let mut senders = self.sse_response_senders.write().await;
        senders.insert(session_id.to_string(), sender);
    }

    /// Send a JSON-RPC response to a specific SSE client session
    pub async fn send_sse_response(&self, session_id: &str, message: String) -> bool {
        let senders = self.sse_response_senders.read().await;
        if let Some(sender) = senders.get(session_id) {
            sender.send(message).await.is_ok()
        } else {
            false
        }
    }

    /// Remove an SSE response channel (called on disconnect)
    pub async fn remove_sse_sender(&self, session_id: &str) {
        let mut senders = self.sse_response_senders.write().await;
        senders.remove(session_id);
    }

    /// Broadcast an SSE event
    pub fn broadcast_event(&self, event: SseEvent) {
        let _ = self.sse_tx.send(event);
    }
}

/// HTTP transport for MCP server
pub struct HttpTransport {
    state: Arc<HttpTransportState>,
}

impl HttpTransport {
    pub fn new(
        ctx: Arc<ToolContext>,
        registry: ToolRegistry,
        logger: McpLogger,
        config: HttpTransportConfig,
    ) -> Self {
        Self {
            state: Arc::new(HttpTransportState::new(ctx, registry, logger, config)),
        }
    }

    /// Build the Axum router
    ///
    /// Note: CORS is intentionally not configured. This server is designed for
    /// non-browser MCP clients (Claude Code, Claude Desktop, etc.) which ignore
    /// CORS. Browser-based requests will fail, which is the intended behavior
    /// for security reasons.
    pub fn build_router(&self) -> Router {
        Router::new()
            .route("/mcp", post(handle_json_rpc))
            .route("/mcp/sse", get(handle_sse))
            .route("/mcp/health", get(health_check))
            .route("/mcp/connections", get(list_connections))
            .route("/mcp/logs", get(get_logs))
            .fallback(handle_unmatched)
            .with_state(self.state.clone())
    }

    /// Start the HTTP server
    ///
    /// Security: Validates that the server is bound to localhost only before starting.
    pub async fn start(self) -> Result<HttpServerHandle, HttpTransportError> {
        // Security: Validate localhost-only binding
        self.state.config.validate()?;

        let addr: SocketAddr = format!("{}:{}", self.state.config.host, self.state.config.port)
            .parse()
            .map_err(|e| HttpTransportError::ConfigError(format!("Invalid address: {}", e)))?;

        let router = self.build_router();

        let listener = tokio::net::TcpListener::bind(addr).await.map_err(|e| {
            HttpTransportError::BindError(format!("Failed to bind to {}: {}", addr, e))
        })?;

        let actual_addr = listener.local_addr().map_err(|e| {
            HttpTransportError::BindError(format!("Failed to get local address: {}", e))
        })?;

        if self.state.config.verbose {
            eprintln!("[MCP HTTP] Starting server on {}", actual_addr);
        }

        let (shutdown_tx, shutdown_rx) = oneshot::channel();

        tokio::spawn(async move {
            axum::serve(listener, router)
                .with_graceful_shutdown(async {
                    let _ = shutdown_rx.await;
                    eprintln!("[MCP HTTP] Server shutting down");
                })
                .await
                .unwrap_or_else(|e| eprintln!("[MCP HTTP] Server error: {}", e));
        });

        Ok(HttpServerHandle {
            addr: actual_addr,
            shutdown_tx,
        })
    }

    /// Get the transport state (for sharing with McpServer)
    pub fn state(&self) -> Arc<HttpTransportState> {
        self.state.clone()
    }
}

/// Handle for controlling the HTTP server
pub struct HttpServerHandle {
    pub addr: SocketAddr,
    shutdown_tx: oneshot::Sender<()>,
}

impl HttpServerHandle {
    pub fn shutdown(self) {
        let _ = self.shutdown_tx.send(());
    }
}

/// Custom header name for MCP session ID
const MCP_SESSION_ID_HEADER: &str = "mcp-session-id";

/// Query parameters for the /mcp POST endpoint
#[derive(Debug, Deserialize)]
struct McpQuery {
    /// Session ID for SSE transport (set by the SSE endpoint URL)
    #[serde(rename = "sessionId", default)]
    session_id: Option<String>,
}

/// Handle JSON-RPC requests and notifications
///
/// Supports two modes:
/// - **SSE transport**: Client connects via /mcp/sse, receives endpoint URL with sessionId,
///   then POSTs here. Responses are sent back via the SSE stream, HTTP returns 202.
/// - **Direct HTTP**: Client POSTs directly. Responses are returned in the HTTP body.
async fn handle_json_rpc(
    State(state): State<Arc<HttpTransportState>>,
    Query(query): Query<McpQuery>,
    headers: HeaderMap,
    Json(request): Json<JsonRpcRequest>,
) -> Response {
    let start = Instant::now();
    let via_sse = query.session_id.is_some();

    // Extract session ID from header (direct HTTP) or query param (SSE transport)
    let session_id = query
        .session_id
        .clone()
        .or_else(|| {
            headers
                .get(MCP_SESSION_ID_HEADER)
                .and_then(|v| v.to_str().ok())
                .map(|s| s.to_string())
        });

    // Resolve client_id from session, or generate a new one
    let client_id = if let Some(ref sid) = session_id {
        if let Some(existing_client) = state.get_client_for_session(sid).await {
            state.record_request(&existing_client).await;
            existing_client
        } else {
            format!("http-{}", &sid[..8.min(sid.len())])
        }
    } else {
        format!("http-{}", uuid::Uuid::new_v4().to_string()[..8].to_string())
    };

    let is_notification = request.is_notification();

    if state.config.verbose {
        let msg_type = if is_notification {
            "Notification"
        } else {
            "Request"
        };
        let session_present = session_id.is_some();
        eprintln!(
            "[MCP HTTP] {}: {} (id: {:?}), session_present: {}",
            msg_type,
            request.method,
            request.id,
            session_present
        );
    }

    // Handle notifications (no response expected per JSON-RPC spec)
    if is_notification {
        let notif_start = Instant::now();
        let _ = dispatch_method(&state, &request).await;

        let entry = LogEntry::success(
            format!("[{}]", request.method),
            None,
            format!("{} notification received", request.method),
            notif_start.elapsed(),
            Some(client_id.clone()),
        );
        state.logger.log(entry.clone());
        state.broadcast_event(SseEvent {
            event_type: "log".to_string(),
            data: serde_json::to_value(&entry).unwrap_or_default(),
        });

        return if via_sse {
            StatusCode::ACCEPTED.into_response()
        } else {
            Json(serde_json::json!({})).into_response()
        };
    }

    // Handle initialize separately to manage session creation
    if request.method == "initialize" {
        let init_start = Instant::now();
        match handle_initialize(&request) {
            Ok(init_result) => {
                // Extract client info for logging
                let client_name = request
                    .params
                    .as_ref()
                    .and_then(|p| p.get("clientInfo"))
                    .and_then(|c| c.get("name"))
                    .and_then(|n| n.as_str())
                    .unwrap_or("Unknown")
                    .to_string();
                let client_version = request
                    .params
                    .as_ref()
                    .and_then(|p| p.get("clientInfo"))
                    .and_then(|c| c.get("version"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("?")
                    .to_string();

                let user_agent = headers
                    .get("user-agent")
                    .and_then(|v| v.to_str().ok())
                    .map(|s| s.to_string())
                    .or_else(|| Some(format!("{} v{}", client_name, client_version)));

                // For SSE transport, the session is already registered by handle_sse.
                // For direct HTTP, register a new session.
                if !via_sse {
                    state
                        .register_connection(&client_id, None, user_agent.clone())
                        .await;
                    state
                        .register_session(&init_result.session_id, &client_id)
                        .await;
                }

                // Update connection info with client details
                state
                    .register_connection(&client_id, None, user_agent)
                    .await;

                let entry = LogEntry::success(
                    "[connect]".to_string(),
                    None,
                    format!("Client connected: {} v{}", client_name, client_version),
                    init_start.elapsed(),
                    Some(client_id.clone()),
                );
                state.logger.log(entry.clone());
                state.broadcast_event(SseEvent {
                    event_type: "log".to_string(),
                    data: serde_json::to_value(&entry).unwrap_or_default(),
                });

                let response = JsonRpcResponse::success(request.id.clone(), init_result.response);

                if via_sse {
                    let json = serde_json::to_string(&response).unwrap_or_default();
                    state
                        .send_sse_response(query.session_id.as_ref().unwrap(), json)
                        .await;
                    return StatusCode::ACCEPTED.into_response();
                }

                // Direct HTTP: return response with session header
                let json_body = Json(response);
                let mut res = json_body.into_response();
                if let Ok(header_value) = HeaderValue::from_str(&init_result.session_id) {
                    res.headers_mut()
                        .insert(HeaderName::from_static(MCP_SESSION_ID_HEADER), header_value);
                }
                return res;
            }
            Err(error) => {
                let response = JsonRpcResponse::error(request.id.clone(), error);
                if via_sse {
                    let json = serde_json::to_string(&response).unwrap_or_default();
                    state
                        .send_sse_response(query.session_id.as_ref().unwrap(), json)
                        .await;
                    return StatusCode::ACCEPTED.into_response();
                }
                return Json(response).into_response();
            }
        }
    }

    // For non-initialize methods, dispatch normally
    let result = dispatch_method(&state, &request).await;
    let duration = start.elapsed();

    // Build response and log
    let json_rpc_response = match &result {
        Ok(value) => {
            // Log tool calls
            if request.method == "tools/call" {
                let tool_name = request
                    .params
                    .as_ref()
                    .and_then(|p| p.get("name"))
                    .and_then(|n| n.as_str())
                    .unwrap_or("unknown")
                    .to_string();

                let summary = serde_json::to_string(value).unwrap_or_else(|_| "{}".to_string());

                let entry = LogEntry::success(
                    tool_name,
                    request.params.clone(),
                    summary,
                    duration,
                    Some(client_id.clone()),
                );
                state.logger.log(entry.clone());
                state.broadcast_event(SseEvent {
                    event_type: "log".to_string(),
                    data: serde_json::to_value(&entry).unwrap_or_default(),
                });
            }
            // Log tools/list to show tool discovery
            else if request.method == "tools/list" {
                let tool_count = value
                    .get("tools")
                    .and_then(|t| t.as_array())
                    .map(|a| a.len())
                    .unwrap_or(0);

                let entry = LogEntry::success(
                    "[discover]".to_string(),
                    None,
                    format!("Client discovered {} tools", tool_count),
                    duration,
                    Some(client_id.clone()),
                );
                state.logger.log(entry.clone());
                state.broadcast_event(SseEvent {
                    event_type: "log".to_string(),
                    data: serde_json::to_value(&entry).unwrap_or_default(),
                });
            }
            // Log other methods (ping, etc.)
            else {
                let entry = LogEntry::success(
                    format!("[{}]", request.method),
                    request.params.clone(),
                    format!("{} completed", request.method),
                    duration,
                    Some(client_id.clone()),
                );
                state.logger.log(entry.clone());
                state.broadcast_event(SseEvent {
                    event_type: "log".to_string(),
                    data: serde_json::to_value(&entry).unwrap_or_default(),
                });
            }

            JsonRpcResponse::success(request.id.clone(), value)
        }
        Err(error) => {
            if request.method == "tools/call" {
                // Log errors for tool calls
                let tool_name = request
                    .params
                    .as_ref()
                    .and_then(|p| p.get("name"))
                    .and_then(|n| n.as_str())
                    .unwrap_or("unknown")
                    .to_string();

                let entry = LogEntry::error(
                    tool_name,
                    request.params.clone(),
                    error.code,
                    error.message.clone(),
                    duration,
                    Some(client_id.clone()),
                );
                state.logger.log(entry.clone());
                state.broadcast_event(SseEvent {
                    event_type: "log".to_string(),
                    data: serde_json::to_value(&entry).unwrap_or_default(),
                });
            } else {
                // Log errors for non-tool methods
                let entry = LogEntry::error(
                    format!("[{}]", request.method),
                    request.params.clone(),
                    error.code,
                    error.message.clone(),
                    duration,
                    Some(client_id.clone()),
                );
                state.logger.log(entry.clone());
                state.broadcast_event(SseEvent {
                    event_type: "log".to_string(),
                    data: serde_json::to_value(&entry).unwrap_or_default(),
                });
            }

            JsonRpcResponse::error(request.id.clone(), error.clone())
        }
    };

    // Route the response: SSE channel or direct HTTP
    if via_sse {
        let json = serde_json::to_string(&json_rpc_response).unwrap_or_default();
        state
            .send_sse_response(query.session_id.as_ref().unwrap(), json)
            .await;
        StatusCode::ACCEPTED.into_response()
    } else {
        Json(json_rpc_response).into_response()
    }
}

/// Dispatch a JSON-RPC method to the appropriate handler
/// Note: "initialize" is handled separately in handle_json_rpc for session management
async fn dispatch_method(
    state: &HttpTransportState,
    request: &JsonRpcRequest,
) -> Result<Value, JsonRpcError> {
    match request.method.as_str() {
        // MCP lifecycle methods
        "initialized" => Ok(Value::Null),
        "ping" => Ok(serde_json::json!({})),

        // Tool methods
        "tools/list" => handle_tools_list(state),
        "tools/call" => handle_tools_call(state, request).await,

        // Unknown method
        other => Err(JsonRpcError::method_not_found(other)),
    }
}

/// Result of handling the initialize method, including the session ID
struct InitializeHandleResult {
    response: Value,
    session_id: String,
}

fn handle_initialize(request: &JsonRpcRequest) -> Result<InitializeHandleResult, JsonRpcError> {
    // Parse client info (optional)
    if let Some(params) = &request.params {
        if let Ok(_init_params) = serde_json::from_value::<InitializeParams>(params.clone()) {
            // Client info is available but we don't need to use it
        }
    }

    // Generate a new session ID for this client
    let session_id = uuid::Uuid::new_v4().to_string();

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

    let response =
        serde_json::to_value(result).map_err(|e| JsonRpcError::internal_error(e.to_string()))?;
    Ok(InitializeHandleResult {
        response,
        session_id,
    })
}

fn handle_tools_list(state: &HttpTransportState) -> Result<Value, JsonRpcError> {
    let tools: Vec<_> = state.registry.list().into_iter().cloned().collect();
    let result = ListToolsResult { tools };
    serde_json::to_value(result).map_err(|e| JsonRpcError::internal_error(e.to_string()))
}

async fn handle_tools_call(
    state: &HttpTransportState,
    request: &JsonRpcRequest,
) -> Result<Value, JsonRpcError> {
    let params: CallToolParams = request
        .params
        .clone()
        .ok_or_else(|| JsonRpcError::invalid_params("Missing params"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let result = state
        .registry
        .dispatch(state.ctx.clone(), &params.name, params.arguments)
        .await?;

    serde_json::to_value(result).map_err(|e| JsonRpcError::internal_error(e.to_string()))
}

/// Handle SSE connections for MCP SSE transport
///
/// MCP SSE transport flow:
/// 1. Client opens SSE connection here
/// 2. Server sends `endpoint` event with the URL for the client to POST JSON-RPC to
/// 3. Client POSTs JSON-RPC requests to that URL (with sessionId query param)
/// 4. Server sends JSON-RPC responses back as `message` events on this stream
async fn handle_sse(State(state): State<Arc<HttpTransportState>>) -> impl IntoResponse {
    // Create a session for this SSE connection
    let session_id = uuid::Uuid::new_v4().to_string();
    let client_id = format!("http-{}", &session_id[..8]);
    let (tx, mut rx) = mpsc::channel::<String>(100);

    // Register the session, connection, and response channel
    state.register_sse_sender(&session_id, tx).await;
    state
        .register_connection(&client_id, None, None)
        .await;
    state.register_session(&session_id, &client_id).await;

    // The endpoint URL tells the client where to POST JSON-RPC requests
    let endpoint_path = format!("/mcp?sessionId={}", session_id);
    let mut broadcast_rx = state.sse_tx.subscribe();
    let state_cleanup = state.clone();
    let session_cleanup = session_id.clone();
    let client_cleanup = client_id.clone();

    // Log SSE connection opened
    let entry = LogEntry::success(
        "[sse-connect]".to_string(),
        None,
        format!("SSE connection opened: {}", client_id),
        Duration::from_millis(0),
        Some(client_id.clone()),
    );
    state.logger.log(entry.clone());
    state.broadcast_event(SseEvent {
        event_type: "log".to_string(),
        data: serde_json::to_value(&entry).unwrap_or_default(),
    });

    if state.config.verbose {
        eprintln!(
            "[MCP HTTP] SSE connection opened: session={}, client={}",
            session_id, client_id
        );
    }

    let stream = async_stream::stream! {
        // Send the endpoint event so the client knows where to POST
        yield Ok::<_, Infallible>(axum::response::sse::Event::default()
            .event("endpoint")
            .data(endpoint_path));

        loop {
            tokio::select! {
                // JSON-RPC responses destined for this client
                msg = rx.recv() => {
                    match msg {
                        Some(data) => {
                            yield Ok(axum::response::sse::Event::default()
                                .event("message")
                                .data(data));
                        }
                        None => break, // Channel closed
                    }
                }
                // Broadcast events (logs, notifications) for all connected clients
                event = broadcast_rx.recv() => {
                    match event {
                        Ok(sse_event) => {
                            yield Ok(axum::response::sse::Event::default()
                                .event(&sse_event.event_type)
                                .data(sse_event.data.to_string()));
                        }
                        Err(broadcast::error::RecvError::Lagged(_)) => continue,
                        Err(broadcast::error::RecvError::Closed) => break,
                    }
                }
            }
        }

        // Log SSE disconnect
        let entry = LogEntry::success(
            "[disconnect]".to_string(),
            None,
            format!("Client disconnected: {}", client_cleanup),
            Duration::from_millis(0),
            Some(client_cleanup.clone()),
        );
        state_cleanup.logger.log(entry.clone());
        state_cleanup.broadcast_event(SseEvent {
            event_type: "log".to_string(),
            data: serde_json::to_value(&entry).unwrap_or_default(),
        });

        // Cleanup on disconnect
        state_cleanup.remove_sse_sender(&session_cleanup).await;
        state_cleanup.remove_connection(&client_cleanup).await;
    };

    Sse::new(stream).keep_alive(
        axum::response::sse::KeepAlive::new()
            .interval(Duration::from_secs(15))
            .text("ping"),
    )
}

/// Health check endpoint
async fn health_check() -> &'static str {
    "OK"
}

/// List active connections
async fn list_connections(State(state): State<Arc<HttpTransportState>>) -> impl IntoResponse {
    let connections = state.get_connections().await;
    Json(serde_json::json!({
        "connections": connections,
        "count": connections.len()
    }))
}

/// Get recent logs
async fn get_logs(State(state): State<Arc<HttpTransportState>>) -> impl IntoResponse {
    let entries = state.logger.recent(100);
    Json(serde_json::json!({
        "entries": entries,
        "count": entries.len(),
        "mode": format!("{:?}", state.logger.mode())
    }))
}

/// Fallback handler for unmatched routes — logs and returns 404
async fn handle_unmatched(
    State(state): State<Arc<HttpTransportState>>,
    req: axum::extract::Request,
) -> impl IntoResponse {
    let method = req.method().to_string();
    let uri = req.uri().to_string();

    let entry = LogEntry::error(
        "[unmatched]".to_string(),
        None,
        -32001,
        format!("{} {} — no matching route", method, uri),
        Duration::from_millis(0),
        None,
    );
    state.logger.log(entry.clone());
    state.broadcast_event(SseEvent {
        event_type: "log".to_string(),
        data: serde_json::to_value(&entry).unwrap_or_default(),
    });

    StatusCode::NOT_FOUND
}

/// HTTP transport errors
#[derive(Debug, thiserror::Error)]
pub enum HttpTransportError {
    #[error("Configuration error: {0}")]
    ConfigError(String),

    #[error("Failed to bind: {0}")]
    BindError(String),
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_connection_info() {
        let mut conn = ConnectionInfo::new(
            "test-client".to_string(),
            Some("127.0.0.1".to_string()),
            Some("TestAgent/1.0".to_string()),
        );

        assert_eq!(conn.request_count, 0);
        conn.record_request();
        assert_eq!(conn.request_count, 1);
    }

    #[test]
    fn test_sse_event_serialization() {
        let event = SseEvent {
            event_type: "log".to_string(),
            data: serde_json::json!({"tool": "test"}),
        };

        let json = serde_json::to_string(&event).unwrap();
        assert!(json.contains("log"));
        assert!(json.contains("test"));
    }

    #[test]
    fn test_is_localhost() {
        // Valid localhost addresses
        assert!(is_localhost("127.0.0.1"));
        assert!(is_localhost("localhost"));
        assert!(is_localhost("LOCALHOST")); // case insensitive
        assert!(is_localhost("LocalHost")); // case insensitive

        // Invalid (non-localhost) addresses
        assert!(!is_localhost("0.0.0.0"));
        assert!(!is_localhost("192.168.1.1"));
        assert!(!is_localhost("10.0.0.1"));
        assert!(!is_localhost("example.com"));
        assert!(is_localhost("::1")); // IPv6 localhost
        assert!(is_localhost("[::1]")); // IPv6 localhost with brackets
    }

    #[test]
    fn test_config_validate_localhost() {
        // Valid localhost config
        let config = HttpTransportConfig {
            host: "127.0.0.1".to_string(),
            port: 3100,
            verbose: false,
        };
        assert!(config.validate().is_ok());

        // Valid localhost config (hostname)
        let config = HttpTransportConfig {
            host: "localhost".to_string(),
            port: 3100,
            verbose: false,
        };
        assert!(config.validate().is_ok());
    }

    #[test]
    fn test_config_validate_rejects_non_localhost() {
        // Invalid: bind to all interfaces
        let config = HttpTransportConfig {
            host: "0.0.0.0".to_string(),
            port: 3100,
            verbose: false,
        };
        let result = config.validate();
        assert!(result.is_err());
        assert!(result.unwrap_err().to_string().contains("localhost"));

        // Invalid: bind to private IP
        let config = HttpTransportConfig {
            host: "192.168.1.100".to_string(),
            port: 3100,
            verbose: false,
        };
        assert!(config.validate().is_err());

        // Invalid: bind to external hostname
        let config = HttpTransportConfig {
            host: "example.com".to_string(),
            port: 3100,
            verbose: false,
        };
        assert!(config.validate().is_err());
    }

    #[test]
    fn test_config_validate_rejects_privileged_ports() {
        // Invalid: privileged port 80
        let config = HttpTransportConfig {
            host: "127.0.0.1".to_string(),
            port: 80,
            verbose: false,
        };
        let result = config.validate();
        assert!(result.is_err());
        let err_msg = result.unwrap_err().to_string();
        assert!(err_msg.contains("privileged"));
        assert!(err_msg.contains("1024"));

        // Invalid: privileged port 443
        let config = HttpTransportConfig {
            host: "localhost".to_string(),
            port: 443,
            verbose: false,
        };
        assert!(config.validate().is_err());

        // Invalid: port 0
        let config = HttpTransportConfig {
            host: "127.0.0.1".to_string(),
            port: 0,
            verbose: false,
        };
        assert!(config.validate().is_err());

        // Valid: minimum non-privileged port
        let config = HttpTransportConfig {
            host: "127.0.0.1".to_string(),
            port: 1024,
            verbose: false,
        };
        assert!(config.validate().is_ok());

        // Valid: maximum port
        let config = HttpTransportConfig {
            host: "localhost".to_string(),
            port: 65535,
            verbose: false,
        };
        assert!(config.validate().is_ok());
    }
}
