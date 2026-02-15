//! Endpoint Tool Handlers

use crate::db::{validate_endpoint_path, validate_uuid};
use crate::mcp::protocol::{CallToolResult, JsonRpcError, McpToolDefinition};
use crate::mcp::tools::{ToolContext, ToolRegistry};
use crate::models::{
    EndpointConfig, EndpointType, HttpMethod, NewEndpoint, ResponseConfig, ResponseType,
    UpdateEndpointData,
};
use crate::utils::Pipe;
use serde::Deserialize;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Arc;

/// Register all endpoint-related tools
pub fn register_endpoint_tools(registry: &mut ToolRegistry) {
    // list_endpoints
    registry.register(
        McpToolDefinition::new(
            "list_endpoints",
            "List all endpoints for a project",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "project_id": {"type": "string", "description": "Project ID"},
                    "type": {"type": "string", "description": "Filter by endpoint type (mock, webhook, proxy)"},
                    "enabled": {"type": "boolean", "description": "Filter by enabled status"}
                },
                "required": ["project_id"]
            }),
        ),
        handle_list_endpoints,
    );

    // get_endpoint
    registry.register(
        McpToolDefinition::new(
            "get_endpoint",
            "Get details of a specific endpoint",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Endpoint ID"}
                },
                "required": ["id"]
            }),
        ),
        handle_get_endpoint,
    );

    // create_endpoint
    registry.register(
        McpToolDefinition::new(
            "create_endpoint",
            "Create a new endpoint",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "project_id": {"type": "string", "description": "Project ID"},
                    "type": {"type": "string", "description": "Endpoint type: mock, webhook, or proxy"},
                    "name": {"type": "string", "description": "Endpoint name"},
                    "path": {"type": "string", "description": "URL path (e.g., /api/users)"},
                    "method": {"type": "string", "description": "HTTP method (GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD)"},
                    "status_code": {"type": "integer", "description": "Response status code (for mock endpoints)"},
                    "body": {"type": "string", "description": "Response body (for mock endpoints)"},
                    "headers": {"type": "object", "description": "Response headers (for mock endpoints)"},
                    "delay": {"type": "integer", "description": "Response delay in milliseconds"}
                },
                "required": ["project_id", "name", "path", "method"]
            }),
        ),
        handle_create_endpoint,
    );

    // update_endpoint
    registry.register(
        McpToolDefinition::new(
            "update_endpoint",
            "Update an existing endpoint",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Endpoint ID"},
                    "name": {"type": "string", "description": "New endpoint name"},
                    "path": {"type": "string", "description": "New URL path"},
                    "method": {"type": "string", "description": "New HTTP method"},
                    "status_code": {"type": "integer", "description": "New response status code"},
                    "body": {"type": "string", "description": "New response body"},
                    "headers": {"type": "object", "description": "New response headers"},
                    "delay": {"type": "integer", "description": "New response delay"}
                },
                "required": ["id"]
            }),
        ),
        handle_update_endpoint,
    );

    // delete_endpoint
    registry.register(
        McpToolDefinition::new(
            "delete_endpoint",
            "Delete an endpoint",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Endpoint ID to delete"}
                },
                "required": ["id"]
            }),
        ),
        handle_delete_endpoint,
    );

    // toggle_endpoint
    registry.register(
        McpToolDefinition::new(
            "toggle_endpoint",
            "Enable or disable an endpoint",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Endpoint ID"},
                    "enabled": {"type": "boolean", "description": "Whether the endpoint should be enabled"}
                },
                "required": ["id", "enabled"]
            }),
        ),
        handle_toggle_endpoint,
    );
}

#[derive(Deserialize)]
struct ListEndpointsArgs {
    project_id: String,
    #[serde(rename = "type")]
    endpoint_type: Option<String>,
    enabled: Option<bool>,
}

async fn handle_list_endpoints(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: ListEndpointsArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.project_id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let mut endpoints = ctx
        .db
        .get_endpoints(&args.project_id)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    // Apply filters
    if let Some(type_filter) = args.endpoint_type {
        endpoints.retain(|e| {
            let type_str = match e.endpoint_type {
                EndpointType::Mock => "mock",
                EndpointType::Webhook => "webhook",
                EndpointType::Proxy => "proxy",
            };
            type_str.eq_ignore_ascii_case(&type_filter)
        });
    }

    if let Some(enabled_filter) = args.enabled {
        endpoints.retain(|e| e.enabled == enabled_filter);
    }

    Ok(CallToolResult::success(endpoints))
}

#[derive(Deserialize)]
struct GetEndpointArgs {
    id: String,
}

async fn handle_get_endpoint(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: GetEndpointArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let endpoint = ctx
        .db
        .get_endpoint(&args.id)
        .map_err(|_| JsonRpcError::not_found("Endpoint", &args.id))?;

    Ok(CallToolResult::success(endpoint))
}

#[derive(Deserialize)]
struct CreateEndpointArgs {
    project_id: String,
    #[serde(rename = "type", default = "default_endpoint_type")]
    endpoint_type: String,
    name: String,
    path: String,
    method: String,
    status_code: Option<u16>,
    body: Option<String>,
    headers: Option<HashMap<String, String>>,
    delay: Option<u64>,
}

fn default_endpoint_type() -> String {
    "mock".to_string()
}

async fn handle_create_endpoint(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: CreateEndpointArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.project_id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;
    validate_endpoint_path(&args.path).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let endpoint_type = match args.endpoint_type.to_lowercase().as_str() {
        "mock" => EndpointType::Mock,
        "webhook" => EndpointType::Webhook,
        "proxy" => EndpointType::Proxy,
        other => {
            return Err(JsonRpcError::invalid_params(format!(
                "Invalid endpoint type: {}",
                other
            )))
        }
    };

    let method = parse_http_method(&args.method)?;

    let config = EndpointConfig::Mock {
        response: ResponseConfig {
            response_type: ResponseType::Static,
            status_code: args.status_code.unwrap_or(200),
            headers: args.headers.unwrap_or_default(),
            body: args.body.unwrap_or_else(|| "{}".to_string()),
            delay: args.delay,
            variations: None,
            strict_templates: true,
            callbacks: None,
        },
    };

    let new_endpoint = NewEndpoint {
        project_id: args.project_id,
        endpoint_type,
        name: args.name,
        path: args.path,
        method,
        config,
        operation_id: None,
    };

    let endpoint = ctx
        .db
        .create_endpoint(new_endpoint)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(endpoint))
}

#[derive(Deserialize)]
struct UpdateEndpointArgs {
    id: String,
    name: Option<String>,
    path: Option<String>,
    method: Option<String>,
    status_code: Option<u16>,
    body: Option<String>,
    headers: Option<HashMap<String, String>>,
    delay: Option<u64>,
}

async fn handle_update_endpoint(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: UpdateEndpointArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;
    if let Some(ref path) = args.path {
        validate_endpoint_path(path).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;
    }

    // Get existing endpoint first
    let existing = ctx
        .db
        .get_endpoint(&args.id)
        .map_err(|_| JsonRpcError::not_found("Endpoint", &args.id))?;

    let method = if let Some(m) = args.method {
        Some(parse_http_method(&m)?)
    } else {
        None
    };

    // Update config if any response fields are provided
    let config = if args.status_code.is_some()
        || args.body.is_some()
        || args.headers.is_some()
        || args.delay.is_some()
    {
        if let EndpointConfig::Mock { response } = existing.config {
            Some(EndpointConfig::Mock {
                response: ResponseConfig {
                    response_type: response.response_type,
                    status_code: args.status_code.unwrap_or(response.status_code),
                    headers: args.headers.unwrap_or(response.headers),
                    body: args.body.unwrap_or(response.body),
                    delay: args.delay.or(response.delay),
                    variations: response.variations,
                    strict_templates: response.strict_templates,
                    callbacks: response.callbacks,
                },
            })
        } else {
            None
        }
    } else {
        None
    };

    let update_data = UpdateEndpointData {
        name: args.name,
        path: args.path,
        method,
        config,
        ..Default::default()
    };

    let endpoint = ctx
        .db
        .update_endpoint(&args.id, update_data)
        .map_err(|_| JsonRpcError::not_found("Endpoint", &args.id))?;

    Ok(CallToolResult::success(endpoint))
}

#[derive(Deserialize)]
struct DeleteEndpointArgs {
    id: String,
}

async fn handle_delete_endpoint(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: DeleteEndpointArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    ctx.db
        .delete_endpoint(&args.id)
        .map_err(|_| JsonRpcError::not_found("Endpoint", &args.id))?;

    Ok(CallToolResult::success(serde_json::json!({
        "deleted": true,
        "id": args.id
    })))
}

#[derive(Deserialize)]
struct ToggleEndpointArgs {
    id: String,
    enabled: bool,
}

async fn handle_toggle_endpoint(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: ToggleEndpointArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let update_data = UpdateEndpointData {
        enabled: Some(args.enabled),
        ..Default::default()
    };

    let endpoint = ctx
        .db
        .update_endpoint(&args.id, update_data)
        .map_err(|_| JsonRpcError::not_found("Endpoint", &args.id))?;

    Ok(CallToolResult::success(endpoint))
}

fn parse_http_method(method: &str) -> Result<HttpMethod, JsonRpcError> {
    match method.to_uppercase().as_str() {
        "GET" => Ok(HttpMethod::GET),
        "POST" => Ok(HttpMethod::POST),
        "PUT" => Ok(HttpMethod::PUT),
        "PATCH" => Ok(HttpMethod::PATCH),
        "DELETE" => Ok(HttpMethod::DELETE),
        "OPTIONS" => Ok(HttpMethod::OPTIONS),
        "HEAD" => Ok(HttpMethod::HEAD),
        other => Err(JsonRpcError::invalid_params(format!(
            "Invalid HTTP method: {}",
            other
        ))),
    }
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

    fn create_test_project(ctx: &Arc<ToolContext>) -> String {
        ctx.db
            .create_project("Test Project".to_string(), 3001, "".to_string())
            .expect("Failed to create test project")
            .id
    }

    #[tokio::test]
    async fn test_list_endpoints_empty() {
        let ctx = create_test_context();
        let project_id = create_test_project(&ctx);

        let args = serde_json::json!({ "project_id": project_id });
        let result = handle_list_endpoints(ctx, Some(args)).await.unwrap();
        assert!(!result.is_error);

        let endpoints: Vec<serde_json::Value> =
            serde_json::from_str(extract_text(&result)).unwrap();
        assert!(endpoints.is_empty());
    }

    #[tokio::test]
    async fn test_create_endpoint() {
        let ctx = create_test_context();
        let project_id = create_test_project(&ctx);

        let args = serde_json::json!({
            "project_id": project_id,
            "name": "Get Users",
            "path": "/api/users",
            "method": "GET",
            "status_code": 200,
            "body": "{\"users\": []}"
        });

        let result = handle_create_endpoint(ctx, Some(args)).await.unwrap();
        assert!(!result.is_error);

        let endpoint: serde_json::Value = serde_json::from_str(extract_text(&result)).unwrap();
        assert_eq!(endpoint["name"], "Get Users");
        assert_eq!(endpoint["path"], "/api/users");
        assert_eq!(endpoint["method"], "GET");
    }

    #[tokio::test]
    async fn test_create_endpoint_invalid_method() {
        let ctx = create_test_context();
        let project_id = create_test_project(&ctx);

        let args = serde_json::json!({
            "project_id": project_id,
            "name": "Test",
            "path": "/api/test",
            "method": "INVALID"
        });

        let result = handle_create_endpoint(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert!(err.message.contains("Invalid HTTP method"));
    }

    #[tokio::test]
    async fn test_create_endpoint_invalid_path() {
        let ctx = create_test_context();
        let project_id = create_test_project(&ctx);

        let args = serde_json::json!({
            "project_id": project_id,
            "name": "Test",
            "path": "no-leading-slash",
            "method": "GET"
        });

        let result = handle_create_endpoint(ctx, Some(args)).await;
        assert!(result.is_err());
    }

    #[tokio::test]
    async fn test_get_endpoint() {
        let ctx = create_test_context();
        let project_id = create_test_project(&ctx);

        // Create an endpoint first
        let create_args = serde_json::json!({
            "project_id": project_id,
            "name": "Get Endpoint Test",
            "path": "/api/test",
            "method": "POST"
        });
        let create_result = handle_create_endpoint(ctx.clone(), Some(create_args))
            .await
            .unwrap();
        let created: serde_json::Value =
            serde_json::from_str(extract_text(&create_result)).unwrap();
        let endpoint_id = created["id"].as_str().unwrap();

        // Get the endpoint
        let get_args = serde_json::json!({ "id": endpoint_id });
        let get_result = handle_get_endpoint(ctx, Some(get_args)).await.unwrap();
        assert!(!get_result.is_error);

        let endpoint: serde_json::Value = serde_json::from_str(extract_text(&get_result)).unwrap();
        assert_eq!(endpoint["name"], "Get Endpoint Test");
    }

    #[tokio::test]
    async fn test_get_endpoint_not_found() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "id": "00000000-0000-0000-0000-000000000000" });
        let result = handle_get_endpoint(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32001); // Not found
    }

    #[tokio::test]
    async fn test_update_endpoint() {
        let ctx = create_test_context();
        let project_id = create_test_project(&ctx);

        // Create an endpoint first
        let create_args = serde_json::json!({
            "project_id": project_id,
            "name": "Original Name",
            "path": "/api/original",
            "method": "GET"
        });
        let create_result = handle_create_endpoint(ctx.clone(), Some(create_args))
            .await
            .unwrap();
        let created: serde_json::Value =
            serde_json::from_str(extract_text(&create_result)).unwrap();
        let endpoint_id = created["id"].as_str().unwrap();

        // Update the endpoint
        let update_args = serde_json::json!({
            "id": endpoint_id,
            "name": "Updated Name",
            "status_code": 201
        });
        let update_result = handle_update_endpoint(ctx, Some(update_args))
            .await
            .unwrap();
        assert!(!update_result.is_error);

        let endpoint: serde_json::Value =
            serde_json::from_str(extract_text(&update_result)).unwrap();
        assert_eq!(endpoint["name"], "Updated Name");
    }

    #[tokio::test]
    async fn test_delete_endpoint() {
        let ctx = create_test_context();
        let project_id = create_test_project(&ctx);

        // Create an endpoint first
        let create_args = serde_json::json!({
            "project_id": project_id,
            "name": "To Delete",
            "path": "/api/delete",
            "method": "DELETE"
        });
        let create_result = handle_create_endpoint(ctx.clone(), Some(create_args))
            .await
            .unwrap();
        let created: serde_json::Value =
            serde_json::from_str(extract_text(&create_result)).unwrap();
        let endpoint_id = created["id"].as_str().unwrap();

        // Delete the endpoint
        let delete_args = serde_json::json!({ "id": endpoint_id });
        let delete_result = handle_delete_endpoint(ctx.clone(), Some(delete_args))
            .await
            .unwrap();
        assert!(!delete_result.is_error);

        let response: serde_json::Value =
            serde_json::from_str(extract_text(&delete_result)).unwrap();
        assert_eq!(response["deleted"], true);

        // Verify it's actually deleted
        let get_args = serde_json::json!({ "id": endpoint_id });
        let get_result = handle_get_endpoint(ctx, Some(get_args)).await;
        assert!(get_result.is_err());
    }

    #[tokio::test]
    async fn test_toggle_endpoint() {
        let ctx = create_test_context();
        let project_id = create_test_project(&ctx);

        // Create an endpoint first (enabled by default)
        let create_args = serde_json::json!({
            "project_id": project_id,
            "name": "Toggle Test",
            "path": "/api/toggle",
            "method": "GET"
        });
        let create_result = handle_create_endpoint(ctx.clone(), Some(create_args))
            .await
            .unwrap();
        let created: serde_json::Value =
            serde_json::from_str(extract_text(&create_result)).unwrap();
        let endpoint_id = created["id"].as_str().unwrap();
        assert_eq!(created["enabled"], true);

        // Disable the endpoint
        let toggle_args = serde_json::json!({ "id": endpoint_id, "enabled": false });
        let toggle_result = handle_toggle_endpoint(ctx.clone(), Some(toggle_args))
            .await
            .unwrap();
        let toggled: serde_json::Value =
            serde_json::from_str(extract_text(&toggle_result)).unwrap();
        assert_eq!(toggled["enabled"], false);

        // Enable it again
        let toggle_args2 = serde_json::json!({ "id": endpoint_id, "enabled": true });
        let toggle_result2 = handle_toggle_endpoint(ctx, Some(toggle_args2))
            .await
            .unwrap();
        let toggled2: serde_json::Value =
            serde_json::from_str(extract_text(&toggle_result2)).unwrap();
        assert_eq!(toggled2["enabled"], true);
    }

    #[tokio::test]
    async fn test_list_endpoints_with_filter() {
        let ctx = create_test_context();
        let project_id = create_test_project(&ctx);

        // Create multiple endpoints
        let args1 = serde_json::json!({
            "project_id": project_id,
            "name": "Enabled Mock",
            "path": "/api/enabled",
            "method": "GET"
        });
        let args2 = serde_json::json!({
            "project_id": project_id,
            "name": "Disabled Mock",
            "path": "/api/disabled",
            "method": "POST"
        });
        handle_create_endpoint(ctx.clone(), Some(args1))
            .await
            .unwrap();
        let create_result2 = handle_create_endpoint(ctx.clone(), Some(args2))
            .await
            .unwrap();
        let created2: serde_json::Value =
            serde_json::from_str(extract_text(&create_result2)).unwrap();
        let endpoint2_id = created2["id"].as_str().unwrap();

        // Disable the second endpoint
        let toggle_args = serde_json::json!({ "id": endpoint2_id, "enabled": false });
        handle_toggle_endpoint(ctx.clone(), Some(toggle_args))
            .await
            .unwrap();

        // List all endpoints
        let list_args = serde_json::json!({ "project_id": project_id });
        let list_result = handle_list_endpoints(ctx.clone(), Some(list_args))
            .await
            .unwrap();
        let all: Vec<serde_json::Value> = serde_json::from_str(extract_text(&list_result)).unwrap();
        assert_eq!(all.len(), 2);

        // List only enabled endpoints
        let list_args_enabled = serde_json::json!({ "project_id": project_id, "enabled": true });
        let list_result_enabled = handle_list_endpoints(ctx, Some(list_args_enabled))
            .await
            .unwrap();
        let enabled: Vec<serde_json::Value> =
            serde_json::from_str(extract_text(&list_result_enabled)).unwrap();
        assert_eq!(enabled.len(), 1);
        assert_eq!(enabled[0]["name"], "Enabled Mock");
    }

    #[tokio::test]
    async fn test_parse_http_methods() {
        // Test all valid HTTP methods
        assert!(parse_http_method("GET").is_ok());
        assert!(parse_http_method("get").is_ok()); // case insensitive
        assert!(parse_http_method("POST").is_ok());
        assert!(parse_http_method("PUT").is_ok());
        assert!(parse_http_method("PATCH").is_ok());
        assert!(parse_http_method("DELETE").is_ok());
        assert!(parse_http_method("OPTIONS").is_ok());
        assert!(parse_http_method("HEAD").is_ok());

        // Test invalid methods
        assert!(parse_http_method("INVALID").is_err());
        assert!(parse_http_method("CONNECT").is_err());
    }
}
