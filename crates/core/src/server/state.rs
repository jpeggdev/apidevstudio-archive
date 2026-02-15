//! Server State Management
//!
//! Manages endpoints, sequential counters, and database connections for the server.

use crate::models::{CallbackConfig, Endpoint, Flow, FlowNode, FlowNodeConfig, FlowNodeType, FlowEdge, ProjectSettings};
use crate::{Database, LocalDatabase};
use parking_lot::RwLock;
use regex::Regex;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;

use super::ServerError;

/// Source of endpoint data
pub enum EndpointSource {
    /// Load from SQLite database
    Database {
        db: Arc<Database>,
        project_id: String,
    },
    /// Load from JSON files
    Json { path: PathBuf },
}

impl std::fmt::Debug for EndpointSource {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Database { project_id, .. } => f
                .debug_struct("Database")
                .field("project_id", project_id)
                .finish_non_exhaustive(),
            Self::Json { path } => f.debug_struct("Json").field("path", path).finish(),
        }
    }
}

/// Compiled endpoint with regex pattern for matching
#[derive(Debug, Clone)]
pub struct CompiledEndpoint {
    pub endpoint: Endpoint,
    pub path_regex: Regex,
    pub param_names: Vec<String>,
}

impl CompiledEndpoint {
    /// Create a compiled endpoint from an Endpoint
    pub fn new(endpoint: Endpoint) -> Result<Self, ServerError> {
        let (regex, param_names) = path_to_regex(&endpoint.path)?;
        Ok(Self {
            endpoint,
            path_regex: regex,
            param_names,
        })
    }

    /// Extract path parameters from a request path
    pub fn extract_params(&self, path: &str) -> HashMap<String, String> {
        let mut params = HashMap::new();

        if let Some(captures) = self.path_regex.captures(path) {
            for (i, name) in self.param_names.iter().enumerate() {
                if let Some(value) = captures.get(i + 1) {
                    params.insert(name.clone(), value.as_str().to_string());
                }
            }
        }

        params
    }
}

/// Convert OpenAPI-style path to regex
/// e.g., "/api/users/{id}" -> /^\/api\/users\/([^\/]+)$/
fn path_to_regex(path: &str) -> Result<(Regex, Vec<String>), ServerError> {
    let mut param_names = Vec::new();
    let param_regex = Regex::new(r"\{([^}]+)\}").unwrap();

    // Extract parameter names
    for capture in param_regex.captures_iter(path) {
        if let Some(name) = capture.get(1) {
            param_names.push(name.as_str().to_string());
        }
    }

    // Convert path to regex pattern
    let mut pattern = path.replace('/', r"\/").to_string();

    // Replace {param} with capture groups
    let param_pattern = Regex::new(r"\{[^}]+\}").unwrap();
    pattern = param_pattern.replace_all(&pattern, "([^/]+)").to_string();

    let regex = Regex::new(&format!("^{}$", pattern))
        .map_err(|e| ServerError::ConfigError(format!("Invalid path pattern '{}': {}", path, e)))?;

    Ok((regex, param_names))
}

/// Shared application state
pub struct AppState {
    /// Source of endpoint data
    source: EndpointSource,
    /// Compiled endpoints (enabled only)
    endpoints: RwLock<Vec<CompiledEndpoint>>,
    /// Sequential counters for mock responses
    sequential_counters: RwLock<HashMap<String, usize>>,
    /// Database connection (if using database source)
    database: Option<Arc<Database>>,
    /// Local database for sensitive data (requests, recordings)
    local_database: Option<Arc<LocalDatabase>>,
    /// Project ID (if using database source)
    project_id: Option<String>,
    /// Project settings (for webhook timeout, etc.)
    project_settings: ProjectSettings,
    /// Environment variables from the active environment
    env_vars: RwLock<HashMap<String, String>>,
    /// Current recording session (session_id, last_activity_time)
    recording_session: RwLock<Option<(String, std::time::Instant)>>,
    /// Active flows indexed by flow ID
    active_flows: RwLock<HashMap<String, Flow>>,
}

impl AppState {
    /// Create empty state (for testing)
    pub fn new() -> Self {
        Self {
            source: EndpointSource::Json {
                path: PathBuf::new(),
            },
            endpoints: RwLock::new(Vec::new()),
            sequential_counters: RwLock::new(HashMap::new()),
            database: None,
            local_database: None,
            project_id: None,
            project_settings: ProjectSettings::default(),
            env_vars: RwLock::new(HashMap::new()),
            recording_session: RwLock::new(None),
            active_flows: RwLock::new(HashMap::new()),
        }
    }

    /// Create state from database
    pub fn from_database(
        db: Arc<Database>,
        local_db: Arc<LocalDatabase>,
        project_id: &str,
        endpoints: Vec<Endpoint>,
        settings: ProjectSettings,
    ) -> Result<Self, ServerError> {
        let compiled = compile_endpoints(endpoints)?;

        Ok(Self {
            source: EndpointSource::Database {
                db: Arc::clone(&db),
                project_id: project_id.to_string(),
            },
            endpoints: RwLock::new(compiled),
            sequential_counters: RwLock::new(HashMap::new()),
            database: Some(db),
            local_database: Some(local_db),
            project_id: Some(project_id.to_string()),
            project_settings: settings,
            env_vars: RwLock::new(HashMap::new()),
            recording_session: RwLock::new(None),
            active_flows: RwLock::new(HashMap::new()),
        })
    }

    /// Create state from JSON files
    pub fn from_json(
        path: PathBuf,
        endpoints: Vec<Endpoint>,
        settings: ProjectSettings,
    ) -> Result<Self, ServerError> {
        let compiled = compile_endpoints(endpoints)?;

        Ok(Self {
            source: EndpointSource::Json { path },
            endpoints: RwLock::new(compiled),
            sequential_counters: RwLock::new(HashMap::new()),
            database: None,
            local_database: None,
            project_id: None,
            project_settings: settings,
            env_vars: RwLock::new(HashMap::new()),
            recording_session: RwLock::new(None),
            active_flows: RwLock::new(HashMap::new()),
        })
    }

    /// Create state from JSON files with local database for request logging
    pub fn from_json_with_local_db(
        path: PathBuf,
        local_db: Arc<LocalDatabase>,
        project_id: &str,
        endpoints: Vec<Endpoint>,
        settings: ProjectSettings,
    ) -> Result<Self, ServerError> {
        let compiled = compile_endpoints(endpoints)?;

        Ok(Self {
            source: EndpointSource::Json { path },
            endpoints: RwLock::new(compiled),
            sequential_counters: RwLock::new(HashMap::new()),
            database: None,
            local_database: Some(local_db),
            project_id: Some(project_id.to_string()),
            project_settings: settings,
            env_vars: RwLock::new(HashMap::new()),
            recording_session: RwLock::new(None),
            active_flows: RwLock::new(HashMap::new()),
        })
    }

    /// Find a matching endpoint for method and path
    pub fn find_endpoint(
        &self,
        method: &str,
        path: &str,
    ) -> Option<(CompiledEndpoint, HashMap<String, String>)> {
        let endpoints = self.endpoints.read();

        for compiled in endpoints.iter() {
            let endpoint_method = format!("{:?}", compiled.endpoint.method).to_uppercase();
            if endpoint_method == method && compiled.path_regex.is_match(path) {
                let params = compiled.extract_params(path);
                return Some((compiled.clone(), params));
            }
        }

        None
    }

    /// Get all endpoints
    pub fn get_endpoints(&self) -> Vec<Endpoint> {
        self.endpoints
            .read()
            .iter()
            .map(|c| c.endpoint.clone())
            .collect()
    }

    /// Reload endpoints from source
    pub fn reload_endpoints(&self) -> Result<(), ServerError> {
        let endpoints = match &self.source {
            EndpointSource::Database { db, project_id } => db
                .get_endpoints(project_id)
                .map_err(|e| ServerError::DatabaseError(e.to_string()))?,
            EndpointSource::Json { path } => {
                let endpoints_path = path.join("endpoints.json");
                if endpoints_path.exists() {
                    let content = fs::read_to_string(&endpoints_path).map_err(|e| {
                        ServerError::FileError(format!("Failed to read endpoints.json: {}", e))
                    })?;

                    let file: super::EndpointsFile =
                        serde_json::from_str(&content).map_err(|e| {
                            ServerError::ParseError(format!("Invalid endpoints.json: {}", e))
                        })?;

                    file.endpoints
                } else {
                    Vec::new()
                }
            }
        };

        let compiled = compile_endpoints(endpoints)?;
        *self.endpoints.write() = compiled;

        Ok(())
    }

    /// Get and increment sequential counter for an endpoint
    pub fn next_sequential(&self, endpoint_id: &str) -> usize {
        let mut counters = self.sequential_counters.write();
        let counter = counters.entry(endpoint_id.to_string()).or_insert(0);
        let value = *counter;
        *counter += 1;
        value
    }

    /// Get database reference (if available)
    pub fn database(&self) -> Option<&Arc<Database>> {
        self.database.as_ref()
    }

    /// Get project ID (if available)
    pub fn project_id(&self) -> Option<&str> {
        self.project_id.as_deref()
    }

    /// Log a request to the local database (if available)
    /// NOTE: Requests are stored in local.db because they contain sensitive data
    pub fn log_request(&self, request: crate::models::LoggedRequest) -> Option<String> {
        if let (Some(local_db), Some(_project_id)) = (&self.local_database, &self.project_id) {
            match local_db.log_request(request) {
                Ok(id) => Some(id),
                Err(e) => {
                    tracing::error!("Failed to log request: {}", e);
                    None
                }
            }
        } else {
            None
        }
    }

    /// Get recordings for an endpoint (for proxy mock mode)
    /// NOTE: Recordings are stored in local.db because they contain sensitive data
    pub fn get_recordings(&self, endpoint_id: &str) -> Vec<crate::models::Request> {
        if let Some(local_db) = &self.local_database {
            local_db.get_recordings(endpoint_id).unwrap_or_default()
        } else {
            Vec::new()
        }
    }

    /// Get local database reference (if available)
    pub fn local_database(&self) -> Option<&Arc<LocalDatabase>> {
        self.local_database.as_ref()
    }

    /// Get webhook timeout in milliseconds
    pub fn webhook_timeout_ms(&self) -> u64 {
        self.project_settings.webhook.timeout_ms
    }

    /// Get project settings reference
    pub fn project_settings(&self) -> &ProjectSettings {
        &self.project_settings
    }

    /// Get environment variables
    pub fn get_env_vars(&self) -> HashMap<String, String> {
        self.env_vars.read().clone()
    }

    /// Set environment variables
    pub fn set_env_vars(&self, vars: HashMap<String, String>) {
        *self.env_vars.write() = vars;
    }

    /// Get or create a recording session ID.
    /// Reuses the current session if the last recording was within 30 seconds,
    /// otherwise creates a new session.
    pub fn get_or_create_session_id(&self) -> String {
        let mut session = self.recording_session.write();
        let now = std::time::Instant::now();

        if let Some((ref id, last_time)) = *session {
            if now.duration_since(last_time).as_secs() < 30 {
                let id = id.clone();
                *session = Some((id.clone(), now));
                return id;
            }
        }

        let new_id = uuid::Uuid::new_v4().to_string();
        *session = Some((new_id.clone(), now));
        new_id
    }

    /// Activate a flow: store it in active_flows for runtime execution
    pub fn activate_flow(&self, flow: Flow) {
        self.active_flows.write().insert(flow.id.clone(), flow);
    }

    /// Deactivate a flow: remove it from active_flows
    pub fn deactivate_flow(&self, flow_id: &str) {
        self.active_flows.write().remove(flow_id);
    }

    /// Get active flows for display
    pub fn get_active_flows(&self) -> Vec<Flow> {
        self.active_flows.read().values().cloned().collect()
    }

    /// Check if any active flow has a trigger node matching this endpoint and execute the graph.
    /// Called from request handlers after a response is built.
    /// Uses tokio::spawn for fire-and-forget async execution.
    pub fn execute_flows_for_endpoint(&self, endpoint_id: &str, env_vars: HashMap<String, String>) {
        let flows = self.active_flows.read();
        let db = self.database.clone();

        for flow in flows.values() {
            // Find trigger nodes whose path matches the endpoint_id
            let has_matching_trigger = flow.nodes.iter().any(|node| {
                matches!(
                    (&node.node_type, &node.config),
                    (FlowNodeType::Trigger, FlowNodeConfig::Trigger { path, .. }) if path == endpoint_id
                )
            });

            if !has_matching_trigger {
                continue;
            }

            let nodes = flow.nodes.clone();
            let edges = flow.edges.clone();
            tracing::info!(
                "Flow '{}': endpoint {} matched trigger node, executing {} nodes",
                flow.name, endpoint_id, nodes.len()
            );
            let env = env_vars.clone();
            let flow_id = flow.id.clone();
            let flow_name = flow.name.clone();
            let db = db.clone();
            tokio::spawn(async move {
                execute_flow_graph(None, &flow_id, &flow_name, nodes, edges, env, "endpoint", db.as_ref()).await;
            });
        }
    }

    /// Manually trigger a flow, running all its nodes from the beginning.
    /// Returns the flow run ID for tracking.
    pub fn trigger_flow_manual(&self, flow_id: &str) -> Result<String, ServerError> {
        let flows = self.active_flows.read();
        let flow = flows
            .get(flow_id)
            .ok_or_else(|| ServerError::ConfigError(format!("Flow '{}' not found in active flows", flow_id)))?;

        tracing::info!(
            "Flow '{}': active_flows has {} nodes for flow_id={}",
            flow.name, flow.nodes.len(), flow.id
        );
        let nodes = flow.nodes.clone();
        let edges = flow.edges.clone();
        let flow_id = flow.id.clone();
        let flow_name = flow.name.clone();
        let env = self.get_env_vars();
        let db = self.database.clone();
        let run_id = uuid::Uuid::new_v4().to_string();

        // Clone before move — caller needs the ID, spawned task owns the clone
        let run_id_for_task = run_id.clone();
        tokio::spawn(async move {
            execute_flow_graph(Some(&run_id_for_task), &flow_id, &flow_name, nodes, edges, env, "manual", db.as_ref()).await;
        });

        Ok(run_id)
    }

    /// Reload active flows from database.
    /// Replaces the entire active_flows map with currently enabled flows.
    pub fn reload_flows(&self) -> Result<(), ServerError> {
        if let EndpointSource::Database { db, project_id } = &self.source {
            let all_flows = db
                .get_flows(project_id)
                .map_err(|e| ServerError::DatabaseError(e.to_string()))?;

            let active: HashMap<String, Flow> = all_flows
                .into_iter()
                .filter(|f| f.enabled)
                .map(|f| (f.id.clone(), f))
                .collect();
            *self.active_flows.write() = active;
        }
        Ok(())
    }

    /// Reload environment variables from database
    pub fn reload_env_vars(&self) -> Result<(), ServerError> {
        if let EndpointSource::Database { db, project_id } = &self.source {
            match db.get_active_environment(project_id) {
                Ok(Some(env)) => {
                    let vars: HashMap<String, String> = env
                        .variables
                        .iter()
                        .filter(|v| v.enabled)
                        .map(|v| (v.key.clone(), v.value.clone()))
                        .collect();
                    self.set_env_vars(vars);
                }
                Ok(None) => {
                    self.set_env_vars(HashMap::new());
                }
                Err(e) => {
                    return Err(ServerError::DatabaseError(e.to_string()));
                }
            }
        }
        Ok(())
    }
}

impl Default for AppState {
    fn default() -> Self {
        Self::new()
    }
}

/// Compile endpoints into regex-matched endpoints, filtering disabled ones
fn compile_endpoints(endpoints: Vec<Endpoint>) -> Result<Vec<CompiledEndpoint>, ServerError> {
    endpoints
        .into_iter()
        .filter(|e| e.enabled)
        .map(CompiledEndpoint::new)
        .collect()
}

/// Execute a flow graph by traversing nodes via edges.
/// Records a FlowRun in the database (when available) with per-node status.
///
/// Traversal: find trigger nodes (roots), then follow edges depth-first.
/// If `run_id` is `None`, a new UUID is generated (used by endpoint-triggered flows).
/// If `run_id` is `Some`, the caller-provided ID is used (for manual triggering).
async fn execute_flow_graph(
    run_id: Option<&str>,
    flow_id: &str,
    flow_name: &str,
    nodes: Vec<FlowNode>,
    edges: Vec<FlowEdge>,
    env_vars: HashMap<String, String>,
    triggered_by: &str,
    db: Option<&Arc<crate::Database>>,
) {
    use crate::models::{FlowRun, FlowRunStatus, FlowStepResult, StepStatus};

    let owned_run_id = run_id
        .map(String::from)
        .unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    let started_at = now_rfc3339();

    tracing::info!(
        "Flow '{}' ({}): starting graph execution with {} nodes, triggered_by={}",
        flow_name, flow_id, nodes.len(), triggered_by
    );

    // Build per-node status tracking (reuses FlowStepResult with node IDs)
    let mut steps_status: Vec<FlowStepResult> = nodes
        .iter()
        .map(|n| FlowStepResult {
            step_id: n.id.clone(),
            status: StepStatus::Pending,
            started_at: None,
            completed_at: None,
            error: None,
        })
        .collect();

    let run = FlowRun {
        id: owned_run_id.clone(),
        flow_id: flow_id.to_string(),
        flow_name: flow_name.to_string(),
        triggered_by: triggered_by.to_string(),
        status: FlowRunStatus::Running,
        steps_status: steps_status.clone(),
        started_at: started_at.clone(),
        completed_at: None,
    };

    if let Some(db) = db {
        if let Err(e) = db.create_flow_run(&run) {
            tracing::error!("Failed to create flow run record: {}", e);
        } else {
            tracing::info!("Flow '{}': created run record {}", flow_name, owned_run_id);
        }
    } else {
        tracing::warn!("Flow '{}': no database available, run will not be persisted", flow_name);
    }

    // Build adjacency: from_node -> list of to_node IDs
    let mut adjacency: HashMap<String, Vec<String>> = HashMap::new();
    for edge in &edges {
        adjacency.entry(edge.from_node.clone()).or_default().push(edge.to_node.clone());
    }

    // Build node lookup
    let node_map: HashMap<&str, (usize, &FlowNode)> = nodes
        .iter()
        .enumerate()
        .map(|(i, n)| (n.id.as_str(), (i, n)))
        .collect();

    // Find trigger nodes (roots of the graph)
    let trigger_ids: Vec<String> = nodes
        .iter()
        .filter(|n| matches!(n.node_type, FlowNodeType::Trigger))
        .map(|n| n.id.clone())
        .collect();

    let mut final_status = FlowRunStatus::Completed;

    // BFS/DFS traversal from trigger nodes
    let mut queue: std::collections::VecDeque<String> = trigger_ids.into();
    let mut visited: std::collections::HashSet<String> = std::collections::HashSet::new();

    while let Some(node_id) = queue.pop_front() {
        if !visited.insert(node_id.clone()) {
            continue;
        }

        let Some(&(idx, node)) = node_map.get(node_id.as_str()) else {
            tracing::warn!("Flow '{}': node {} not found in graph", flow_name, node_id);
            continue;
        };

        steps_status[idx].status = StepStatus::Running;
        steps_status[idx].started_at = Some(now_rfc3339());

        let action_result = execute_node_action(node, &env_vars).await;
        record_node_result(&mut steps_status[idx], action_result, flow_name, &node.id, idx, nodes.len());

        if steps_status[idx].status == StepStatus::Failed {
            final_status = FlowRunStatus::Failed;
            break;
        }

        // Enqueue successor nodes
        if let Some(successors) = adjacency.get(&node_id) {
            for next_id in successors {
                if !visited.contains(next_id) {
                    queue.push_back(next_id.clone());
                }
            }
        }
    }

    let completed_at = now_rfc3339();
    tracing::info!("Flow '{}': execution finished with status {:?}", flow_name, final_status);

    // Mark unvisited nodes as skipped
    for sr in &mut steps_status {
        if sr.status == StepStatus::Pending {
            sr.status = StepStatus::Skipped;
        }
    }

    if let Some(db) = db {
        if let Err(e) = db.update_flow_run(&owned_run_id, &final_status, &steps_status, Some(&completed_at)) {
            tracing::error!("Failed to update flow run record: {}", e);
        } else {
            tracing::info!("Flow '{}': run {} saved to database as {:?}", flow_name, owned_run_id, final_status);
        }
    }
}

/// Returns the current UTC time as an RFC 3339 string.
fn now_rfc3339() -> String {
    chrono::Utc::now().to_rfc3339()
}

/// Execute a node's action based on its type and config.
async fn execute_node_action(
    node: &FlowNode,
    env_vars: &HashMap<String, String>,
) -> Result<(), String> {
    tracing::debug!("Flow node {}: executing {:?}", node.id, node.node_type);

    match &node.config {
        FlowNodeConfig::Trigger { .. } => {
            tracing::debug!("Flow node {}: trigger node (no-op in executor)", node.id);
            Ok(())
        }
        FlowNodeConfig::Action { target_url, delay_ms } => {
            if let Some(ms) = delay_ms {
                tracing::debug!("Flow node {}: waiting {}ms delay", node.id, ms);
                tokio::time::sleep(std::time::Duration::from_millis(*ms)).await;
            }
            if let Some(url) = target_url {
                tracing::debug!("Flow node {}: sending request to {}", node.id, url);
                let callback = CallbackConfig {
                    url: url.clone(),
                    method: "POST".to_string(),
                    headers: HashMap::new(),
                    body: String::new(),
                    delay_ms: 0,
                };
                fire_flow_callback(&callback, env_vars).await
            } else {
                Ok(())
            }
        }
        FlowNodeConfig::Branch { .. } => {
            // Branch nodes route to successors; execution logic is in graph traversal
            tracing::debug!("Flow node {}: branch node (routing handled by graph)", node.id);
            Ok(())
        }
        FlowNodeConfig::Response { delay_ms, .. } => {
            if let Some(ms) = delay_ms {
                tracing::debug!("Flow node {}: waiting {}ms before response", node.id, ms);
                tokio::time::sleep(std::time::Duration::from_millis(*ms)).await;
            }
            tracing::debug!("Flow node {}: response node (handled by request pipeline)", node.id);
            Ok(())
        }
    }
}

/// Record the outcome of a node execution into the step result.
fn record_node_result(
    result: &mut crate::models::FlowStepResult,
    action_result: Result<(), String>,
    flow_name: &str,
    node_id: &str,
    index: usize,
    total: usize,
) {
    use crate::models::StepStatus;

    let step_end = now_rfc3339();
    match action_result {
        Ok(()) => {
            result.status = StepStatus::Completed;
            result.completed_at = Some(step_end);
            tracing::info!("Flow '{}' node {} ({}/{}): completed", flow_name, node_id, index + 1, total);
        }
        Err(err) => {
            result.status = StepStatus::Failed;
            result.completed_at = Some(step_end);
            result.error = Some(err.clone());
            tracing::error!("Flow '{}' node {} ({}/{}): FAILED - {}", flow_name, node_id, index + 1, total, err);
        }
    }
}

/// Fire a single callback from a flow step.
/// Returns Ok(()) on success, Err(message) on failure.
async fn fire_flow_callback(
    callback: &CallbackConfig,
    env_vars: &HashMap<String, String>,
) -> Result<(), String> {
    use crate::validation::validate_url_not_private;

    let resolved_url = crate::server::handlers::substitute_env_vars(&callback.url, env_vars);

    let validated = validate_url_not_private(&resolved_url)
        .map_err(|e| format!("SSRF protection: {}", e))?;

    let mut builder = reqwest::Client::builder()
        .danger_accept_invalid_certs(true)
        .timeout(std::time::Duration::from_secs(30));

    for addr in &validated.validated_addrs {
        builder = builder.resolve(&validated.host, *addr);
    }

    let client = builder
        .build()
        .map_err(|e| format!("HTTP client error: {}", e))?;

    let method = reqwest::Method::from_bytes(callback.method.as_bytes())
        .unwrap_or(reqwest::Method::POST);

    let mut request = client.request(method, &validated.url);

    for (key, value) in &callback.headers {
        request = request.header(key, value);
    }

    if !callback.body.is_empty() {
        request = request.body(callback.body.clone());
    }

    let resp = request
        .send()
        .await
        .map_err(|e| format!("Request to {} failed: {}", validated.url, e))?;

    tracing::info!("Flow callback sent to {}: {}", validated.url, resp.status());
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_path_to_regex_simple() {
        let (regex, params) = path_to_regex("/api/users").unwrap();
        assert!(regex.is_match("/api/users"));
        assert!(!regex.is_match("/api/users/123"));
        assert!(params.is_empty());
    }

    #[test]
    fn test_path_to_regex_with_params() {
        let (regex, params) = path_to_regex("/api/users/{id}").unwrap();
        assert!(regex.is_match("/api/users/123"));
        assert!(regex.is_match("/api/users/abc"));
        assert!(!regex.is_match("/api/users"));
        assert_eq!(params, vec!["id"]);
    }

    #[test]
    fn test_path_to_regex_multiple_params() {
        let (regex, params) = path_to_regex("/api/users/{userId}/posts/{postId}").unwrap();
        assert!(regex.is_match("/api/users/1/posts/2"));
        assert_eq!(params, vec!["userId", "postId"]);
    }
}
