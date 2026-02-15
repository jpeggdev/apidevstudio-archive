//! Request Tool Handlers
//!
//! NOTE: All request operations use the LocalDatabase (local_db) instead of
//! the main Database (db) because requests contain sensitive data
//! like auth headers, cookies, and tokens. See docs/security/security-decisions.md

use crate::db::validate_uuid;
use crate::mcp::protocol::{CallToolResult, JsonRpcError, McpToolDefinition};
use crate::mcp::tools::{ToolContext, ToolRegistry};
use crate::models::RequestFilters;
use crate::utils::Pipe;
use serde::Deserialize;
use serde_json::Value;
use std::sync::Arc;

/// Register all request-related tools
pub fn register_request_tools(registry: &mut ToolRegistry) {
    // list_requests
    registry.register(
        McpToolDefinition::new(
            "list_requests",
            "List captured HTTP requests for a project",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "project_id": {"type": "string", "description": "Project ID"},
                    "method": {"type": "string", "description": "Filter by HTTP method"},
                    "status_code": {"type": "string", "description": "Filter by response status code (e.g., 200 or 2xx)"},
                    "starred_only": {"type": "boolean", "description": "Only return starred requests"},
                    "limit": {"type": "integer", "description": "Maximum number of requests to return"}
                },
                "required": ["project_id"]
            }),
        ),
        handle_list_requests,
    );

    // get_request
    registry.register(
        McpToolDefinition::new(
            "get_request",
            "Get full details of a specific request",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Request ID"}
                },
                "required": ["id"]
            }),
        ),
        handle_get_request,
    );

    // delete_requests
    registry.register(
        McpToolDefinition::new(
            "delete_requests",
            "Delete requests by their IDs",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "ids": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "Array of request IDs to delete"
                    }
                },
                "required": ["ids"]
            }),
        ),
        handle_delete_requests,
    );

    // clear_requests
    registry.register(
        McpToolDefinition::new(
            "clear_requests",
            "Clear all requests for a project",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "project_id": {"type": "string", "description": "Project ID to clear requests for"}
                },
                "required": ["project_id"]
            }),
        ),
        handle_clear_requests,
    );

    // star_request
    registry.register(
        McpToolDefinition::new(
            "star_request",
            "Star or unstar a request",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Request ID"},
                    "starred": {"type": "boolean", "description": "Whether to star the request"}
                },
                "required": ["id", "starred"]
            }),
        ),
        handle_star_request,
    );
}

#[derive(Deserialize)]
struct ListRequestsArgs {
    project_id: String,
    method: Option<String>,
    status_code: Option<String>,
    starred_only: Option<bool>,
    limit: Option<usize>,
}

async fn handle_list_requests(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: ListRequestsArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.project_id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let filters = RequestFilters {
        method: args.method,
        status_code: args.status_code,
        starred_only: args.starred_only.unwrap_or(false),
        limit: args.limit.unwrap_or(100),
    };

    let requests = ctx
        .local_db
        .get_requests(&args.project_id, filters)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(requests))
}

#[derive(Deserialize)]
struct GetRequestArgs {
    id: String,
}

async fn handle_get_request(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: GetRequestArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let request = ctx
        .local_db
        .get_request(&args.id)
        .map_err(|_| JsonRpcError::not_found("Request", &args.id))?;

    Ok(CallToolResult::success(request))
}

#[derive(Deserialize)]
struct DeleteRequestsArgs {
    ids: Vec<String>,
}

async fn handle_delete_requests(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: DeleteRequestsArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    // Validate all IDs before proceeding
    for id in &args.ids {
        validate_uuid(id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;
    }

    let count = args.ids.len();
    ctx.local_db
        .delete_requests(args.ids)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(serde_json::json!({
        "deleted": true,
        "count": count
    })))
}

#[derive(Deserialize)]
struct ClearRequestsArgs {
    project_id: String,
}

async fn handle_clear_requests(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: ClearRequestsArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.project_id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    ctx.local_db
        .delete_all_requests(&args.project_id)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(serde_json::json!({
        "cleared": true,
        "project_id": args.project_id
    })))
}

#[derive(Deserialize)]
struct StarRequestArgs {
    id: String,
    starred: bool,
}

async fn handle_star_request(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: StarRequestArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    ctx.local_db
        .star_request(&args.id, args.starred)
        .map_err(|_| JsonRpcError::not_found("Request", &args.id))?;

    Ok(CallToolResult::success(serde_json::json!({
        "id": args.id,
        "starred": args.starred
    })))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{initialize_in_memory, initialize_local_in_memory};
    use crate::mcp::protocol::ToolContent;
    use crate::{Database, LocalDatabase};

    fn create_test_context() -> Arc<ToolContext> {
        let conn = initialize_in_memory().expect("Failed to initialize test db");
        let local_conn = initialize_local_in_memory().expect("Failed to initialize local test db");
        Arc::new(ToolContext {
            db: Database::new(conn),
            local_db: LocalDatabase::new(local_conn),
        })
    }

    fn extract_text(result: &CallToolResult) -> &str {
        match &result.content[0] {
            ToolContent::Text { text } => text,
        }
    }

    #[tokio::test]
    async fn test_list_requests_empty() {
        let ctx = create_test_context();
        // Create a project first so the project_id is valid in the DB
        let project = ctx
            .db
            .create_project("Test Project".to_string(), 3001, String::new())
            .expect("Failed to create project");

        let args = serde_json::json!({ "project_id": project.id });
        let result = handle_list_requests(ctx, Some(args)).await.unwrap();
        assert!(!result.is_error);
        let requests: Vec<serde_json::Value> = serde_json::from_str(extract_text(&result)).unwrap();
        assert!(requests.is_empty());
    }

    #[tokio::test]
    async fn test_list_requests_missing_args() {
        let ctx = create_test_context();
        let result = handle_list_requests(ctx, None).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
    }

    #[tokio::test]
    async fn test_list_requests_invalid_project_id() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "project_id": "not-a-uuid" });
        let result = handle_list_requests(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params (UUID validation)
    }

    #[tokio::test]
    async fn test_get_request_missing_args() {
        let ctx = create_test_context();
        let result = handle_get_request(ctx, None).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
    }

    #[tokio::test]
    async fn test_get_request_invalid_id() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "id": "not-a-uuid" });
        let result = handle_get_request(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params (UUID validation)
    }

    #[tokio::test]
    async fn test_get_request_not_found() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "id": "00000000-0000-0000-0000-000000000000" });
        let result = handle_get_request(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32001); // Not found
    }

    #[tokio::test]
    async fn test_delete_requests_empty_array() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "ids": [] });
        let result = handle_delete_requests(ctx, Some(args)).await.unwrap();
        assert!(!result.is_error);
        let response: serde_json::Value = serde_json::from_str(extract_text(&result)).unwrap();
        assert_eq!(response["deleted"], true);
        assert_eq!(response["count"], 0);
    }

    #[tokio::test]
    async fn test_delete_requests_missing_args() {
        let ctx = create_test_context();
        let result = handle_delete_requests(ctx, None).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
    }

    #[tokio::test]
    async fn test_delete_requests_invalid_id_in_array() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "ids": ["not-a-uuid"] });
        let result = handle_delete_requests(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params (UUID validation)
    }

    #[tokio::test]
    async fn test_clear_requests_missing_args() {
        let ctx = create_test_context();
        let result = handle_clear_requests(ctx, None).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
    }

    #[tokio::test]
    async fn test_clear_requests_invalid_project_id() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "project_id": "not-a-uuid" });
        let result = handle_clear_requests(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params (UUID validation)
    }

    #[tokio::test]
    async fn test_clear_requests_valid_project() {
        let ctx = create_test_context();
        let project = ctx
            .db
            .create_project("Test Project".to_string(), 3001, String::new())
            .expect("Failed to create project");

        let args = serde_json::json!({ "project_id": project.id });
        let result = handle_clear_requests(ctx, Some(args)).await.unwrap();
        assert!(!result.is_error);
        let response: serde_json::Value = serde_json::from_str(extract_text(&result)).unwrap();
        assert_eq!(response["cleared"], true);
    }

    #[tokio::test]
    async fn test_star_request_missing_args() {
        let ctx = create_test_context();
        let result = handle_star_request(ctx, None).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
    }

    #[tokio::test]
    async fn test_star_request_invalid_id() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "id": "not-a-uuid", "starred": true });
        let result = handle_star_request(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params (UUID validation)
    }

    #[tokio::test]
    async fn test_star_request_not_found() {
        let ctx = create_test_context();
        let args = serde_json::json!({
            "id": "00000000-0000-0000-0000-000000000000",
            "starred": true
        });
        let result = handle_star_request(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32001); // Not found
    }

    #[tokio::test]
    async fn test_register_request_tools() {
        let mut registry = crate::mcp::tools::ToolRegistry::new();
        register_request_tools(&mut registry);

        // Verify all 5 request tools are registered
        assert!(registry.get("list_requests").is_some());
        assert!(registry.get("get_request").is_some());
        assert!(registry.get("delete_requests").is_some());
        assert!(registry.get("clear_requests").is_some());
        assert!(registry.get("star_request").is_some());

        let tools = registry.list();
        assert_eq!(tools.len(), 5);
    }
}
