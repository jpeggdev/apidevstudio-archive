//! Flow Tool Handlers

use crate::db::validate_uuid;
use crate::mcp::protocol::{CallToolResult, JsonRpcError, McpToolDefinition};
use crate::mcp::tools::{ToolContext, ToolRegistry};
use crate::models::{NewFlow, UpdateFlowData};
use crate::utils::Pipe;
use serde::Deserialize;
use serde_json::Value;
use std::sync::Arc;

/// Register all flow-related MCP tools
pub fn register_flow_tools(registry: &mut ToolRegistry) {
    // list_flows
    registry.register(
        McpToolDefinition::new(
            "list_flows",
            "List all flows for a project. Flows are multi-step API workflows that chain triggers and actions.",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "project_id": {"type": "string", "description": "Project ID"}
                },
                "required": ["project_id"]
            }),
        ),
        handle_list_flows,
    );

    // get_flow
    registry.register(
        McpToolDefinition::new(
            "get_flow",
            "Get details of a specific flow including its steps, triggers, and actions",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Flow ID"}
                },
                "required": ["id"]
            }),
        ),
        handle_get_flow,
    );

    // create_flow
    registry.register(
        McpToolDefinition::new(
            "create_flow",
            "Create a new flow. Steps define a sequence of triggers and actions. Trigger types: incoming_request (fires on endpoint hit), delay (waits N ms), after_step (chains after another step). Action types: mock_response (use endpoint's mock), send_callback (HTTP callback), proxy_forward (proxy through endpoint).",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "project_id": {"type": "string", "description": "Project ID"},
                    "name": {"type": "string", "description": "Flow name"},
                    "description": {"type": "string", "description": "Flow description"},
                    "nodes": {"type": "array", "description": "Array of flow nodes with id, node_type, label, position, and config"},
                    "edges": {"type": "array", "description": "Array of flow edges with id, source, target, and optional label"}
                },
                "required": ["project_id", "name", "nodes"]
            }),
        ),
        handle_create_flow,
    );

    // update_flow
    registry.register(
        McpToolDefinition::new(
            "update_flow",
            "Update an existing flow's name, description, nodes, edges, or enabled status",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Flow ID"},
                    "name": {"type": "string", "description": "New flow name"},
                    "description": {"type": "string", "description": "New description"},
                    "nodes": {"type": "array", "description": "New nodes array"},
                    "edges": {"type": "array", "description": "New edges array"},
                    "enabled": {"type": "boolean", "description": "Enable or disable the flow"}
                },
                "required": ["id"]
            }),
        ),
        handle_update_flow,
    );

    // delete_flow
    registry.register(
        McpToolDefinition::new(
            "delete_flow",
            "Delete a flow",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Flow ID to delete"}
                },
                "required": ["id"]
            }),
        ),
        handle_delete_flow,
    );

    // toggle_flow
    registry.register(
        McpToolDefinition::new(
            "toggle_flow",
            "Enable or disable a flow. Enabled flows will execute when their triggers fire.",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Flow ID"},
                    "enabled": {"type": "boolean", "description": "Whether the flow should be enabled"}
                },
                "required": ["id", "enabled"]
            }),
        ),
        handle_toggle_flow,
    );

    // get_flow_runs
    registry.register(
        McpToolDefinition::new(
            "get_flow_runs",
            "Get recent execution history for a flow or all flows in a project",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "project_id": {"type": "string", "description": "Project ID (returns all project runs)"},
                    "flow_id": {"type": "string", "description": "Flow ID (returns runs for this flow only)"},
                    "limit": {"type": "integer", "description": "Maximum number of runs to return (default: 20)"}
                }
            }),
        ),
        handle_get_flow_runs,
    );
}

// --- Handlers ---

#[derive(Deserialize)]
struct ListFlowsArgs {
    project_id: String,
}

async fn handle_list_flows(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: ListFlowsArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.project_id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let flows = ctx
        .db
        .get_flows(&args.project_id)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(flows))
}

#[derive(Deserialize)]
struct GetFlowArgs {
    id: String,
}

async fn handle_get_flow(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: GetFlowArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let flow = ctx
        .db
        .get_flow(&args.id)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(flow))
}

#[derive(Deserialize)]
struct CreateFlowArgs {
    project_id: String,
    name: String,
    description: Option<String>,
    nodes: Value,
    #[serde(default)]
    edges: Value,
}

async fn handle_create_flow(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: CreateFlowArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.project_id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let nodes = serde_json::from_value(args.nodes)
        .map_err(|e| JsonRpcError::invalid_params(format!("Invalid nodes: {}", e)))?;
    let edges = serde_json::from_value(args.edges)
        .map_err(|e| JsonRpcError::invalid_params(format!("Invalid edges: {}", e)))?;

    let new_flow = NewFlow {
        project_id: args.project_id,
        name: args.name,
        description: args.description.unwrap_or_default(),
        nodes,
        edges,
    };

    let flow = ctx
        .db
        .create_flow(new_flow)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(flow))
}

#[derive(Deserialize)]
struct UpdateFlowArgs {
    id: String,
    name: Option<String>,
    description: Option<String>,
    nodes: Option<Value>,
    edges: Option<Value>,
    enabled: Option<bool>,
}

async fn handle_update_flow(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: UpdateFlowArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let nodes = args
        .nodes
        .map(|s| {
            serde_json::from_value(s)
                .map_err(|e| JsonRpcError::invalid_params(format!("Invalid nodes: {}", e)))
        })
        .transpose()?;
    let edges = args
        .edges
        .map(|s| {
            serde_json::from_value(s)
                .map_err(|e| JsonRpcError::invalid_params(format!("Invalid edges: {}", e)))
        })
        .transpose()?;

    let data = UpdateFlowData {
        name: args.name,
        description: args.description,
        nodes,
        edges,
        enabled: args.enabled,
    };

    let flow = ctx
        .db
        .update_flow(&args.id, data)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(flow))
}

#[derive(Deserialize)]
struct DeleteFlowArgs {
    id: String,
}

async fn handle_delete_flow(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: DeleteFlowArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    ctx.db
        .delete_flow(&args.id)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(serde_json::json!({"deleted": true})))
}

#[derive(Deserialize)]
struct ToggleFlowArgs {
    id: String,
    enabled: bool,
}

async fn handle_toggle_flow(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: ToggleFlowArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let data = UpdateFlowData {
        enabled: Some(args.enabled),
        name: None,
        description: None,
        nodes: None,
        edges: None,
    };

    let flow = ctx
        .db
        .update_flow(&args.id, data)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(flow))
}

#[derive(Deserialize)]
struct GetFlowRunsArgs {
    project_id: Option<String>,
    flow_id: Option<String>,
    limit: Option<u32>,
}

async fn handle_get_flow_runs(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: GetFlowRunsArgs = args
        .unwrap_or(Value::Object(Default::default()))
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let limit = args.limit.unwrap_or(20);

    let runs = if let Some(flow_id) = args.flow_id {
        validate_uuid(&flow_id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;
        ctx.db
            .get_flow_runs(&flow_id, limit)
            .map_err(|e| JsonRpcError::internal_error(e.to_string()))?
    } else if let Some(project_id) = args.project_id {
        validate_uuid(&project_id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;
        ctx.db
            .get_flow_runs_for_project(&project_id, limit)
            .map_err(|e| JsonRpcError::internal_error(e.to_string()))?
    } else {
        return Err(JsonRpcError::invalid_params(
            "Either project_id or flow_id is required",
        ));
    };

    Ok(CallToolResult::success(runs))
}
