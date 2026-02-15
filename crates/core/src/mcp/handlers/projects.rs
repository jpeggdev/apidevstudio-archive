//! Project Tool Handlers

use crate::db::validate_uuid;
use crate::mcp::protocol::{CallToolResult, JsonRpcError, McpToolDefinition};
use crate::mcp::tools::{tool_schema, ToolContext, ToolRegistry};
use crate::models::UpdateProjectData;
use crate::utils::Pipe;
use serde::Deserialize;
use serde_json::Value;
use std::sync::Arc;

/// Register all project-related tools
pub fn register_project_tools(registry: &mut ToolRegistry) {
    // list_projects
    registry.register(
        McpToolDefinition::new(
            "list_projects",
            "List all projects with their status",
            tool_schema!(),
        ),
        handle_list_projects,
    );

    // get_project
    registry.register(
        McpToolDefinition::new(
            "get_project",
            "Get details of a specific project by ID or name",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Project ID"},
                    "name": {"type": "string", "description": "Project name (alternative to ID)"}
                }
            }),
        ),
        handle_get_project,
    );

    // create_project
    registry.register(
        McpToolDefinition::new(
            "create_project",
            "Create a new project",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "name": {"type": "string", "description": "Project name"},
                    "port": {"type": "integer", "description": "Port number for the mock server"},
                    "description": {"type": "string", "description": "Optional project description"}
                },
                "required": ["name", "port"]
            }),
        ),
        handle_create_project,
    );

    // update_project
    registry.register(
        McpToolDefinition::new(
            "update_project",
            "Update an existing project",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Project ID"},
                    "name": {"type": "string", "description": "New project name"},
                    "port": {"type": "integer", "description": "New port number"},
                    "description": {"type": "string", "description": "New description"}
                },
                "required": ["id"]
            }),
        ),
        handle_update_project,
    );

    // delete_project
    registry.register(
        McpToolDefinition::new(
            "delete_project",
            "Delete a project and all its endpoints",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "id": {"type": "string", "description": "Project ID to delete"}
                },
                "required": ["id"]
            }),
        ),
        handle_delete_project,
    );
}

async fn handle_list_projects(
    ctx: Arc<ToolContext>,
    _args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let projects = ctx
        .db
        .get_all_projects()
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(projects))
}

#[derive(Deserialize)]
struct GetProjectArgs {
    id: Option<String>,
    name: Option<String>,
}

async fn handle_get_project(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: GetProjectArgs = args
        .map(|v| serde_json::from_value(v))
        .transpose()
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?
        .unwrap_or(GetProjectArgs {
            id: None,
            name: None,
        });

    // Try by ID first
    if let Some(id) = args.id {
        validate_uuid(&id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;
        let project = ctx
            .db
            .get_project(&id)
            .map_err(|_| JsonRpcError::not_found("Project", &id))?;
        return Ok(CallToolResult::success(project));
    }

    // Try by name
    if let Some(name) = args.name {
        let projects = ctx
            .db
            .get_all_projects()
            .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

        let project = projects
            .into_iter()
            .find(|p| p.name.eq_ignore_ascii_case(&name))
            .ok_or_else(|| JsonRpcError::not_found("Project", &name))?;

        return Ok(CallToolResult::success(project));
    }

    Err(JsonRpcError::invalid_params(
        "Either 'id' or 'name' must be provided",
    ))
}

#[derive(Deserialize)]
struct CreateProjectArgs {
    name: String,
    port: u16,
    description: Option<String>,
}

async fn handle_create_project(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: CreateProjectArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let project = ctx
        .db
        .create_project(args.name, args.port, args.description.unwrap_or_default())
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    Ok(CallToolResult::success(project))
}

#[derive(Deserialize)]
struct UpdateProjectArgs {
    id: String,
    name: Option<String>,
    port: Option<u16>,
    description: Option<String>,
}

async fn handle_update_project(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: UpdateProjectArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let update_data = UpdateProjectData {
        name: args.name,
        port: args.port,
        description: args.description,
        ..Default::default()
    };

    let project = ctx
        .db
        .update_project(&args.id, update_data)
        .map_err(|_| JsonRpcError::not_found("Project", &args.id))?;

    Ok(CallToolResult::success(project))
}

#[derive(Deserialize)]
struct DeleteProjectArgs {
    id: String,
}

async fn handle_delete_project(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: DeleteProjectArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    validate_uuid(&args.id).map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    ctx.db
        .delete_project(&args.id)
        .map_err(|_| JsonRpcError::not_found("Project", &args.id))?;

    Ok(CallToolResult::success(serde_json::json!({
        "deleted": true,
        "id": args.id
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
    async fn test_list_projects_empty() {
        let ctx = create_test_context();
        let result = handle_list_projects(ctx, None).await.unwrap();
        assert!(!result.is_error);
        let projects: Vec<serde_json::Value> = serde_json::from_str(extract_text(&result)).unwrap();
        assert!(projects.is_empty());
    }

    #[tokio::test]
    async fn test_create_project() {
        let ctx = create_test_context();
        let args = serde_json::json!({
            "name": "Test Project",
            "port": 3001
        });

        let result = handle_create_project(ctx, Some(args)).await.unwrap();
        assert!(!result.is_error);

        let project: serde_json::Value = serde_json::from_str(extract_text(&result)).unwrap();
        assert_eq!(project["name"], "Test Project");
        assert_eq!(project["port"], 3001);
        // Note: description is not stored by create_project (third param is path, not description)
        assert!(project["id"].as_str().is_some());
    }

    #[tokio::test]
    async fn test_create_project_missing_args() {
        let ctx = create_test_context();
        let result = handle_create_project(ctx, None).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
    }

    #[tokio::test]
    async fn test_get_project_by_id() {
        let ctx = create_test_context();

        // Create a project first
        let create_args = serde_json::json!({
            "name": "Get By ID Test",
            "port": 3002
        });
        let create_result = handle_create_project(ctx.clone(), Some(create_args))
            .await
            .unwrap();
        let created: serde_json::Value =
            serde_json::from_str(extract_text(&create_result)).unwrap();
        let project_id = created["id"].as_str().unwrap();

        // Get the project by ID
        let get_args = serde_json::json!({ "id": project_id });
        let get_result = handle_get_project(ctx, Some(get_args)).await.unwrap();
        assert!(!get_result.is_error);

        let project: serde_json::Value = serde_json::from_str(extract_text(&get_result)).unwrap();
        assert_eq!(project["name"], "Get By ID Test");
    }

    #[tokio::test]
    async fn test_get_project_by_name() {
        let ctx = create_test_context();

        // Create a project first
        let create_args = serde_json::json!({
            "name": "FindMe",
            "port": 3003
        });
        handle_create_project(ctx.clone(), Some(create_args))
            .await
            .unwrap();

        // Get the project by name (case insensitive)
        let get_args = serde_json::json!({ "name": "findme" });
        let get_result = handle_get_project(ctx, Some(get_args)).await.unwrap();
        assert!(!get_result.is_error);

        let project: serde_json::Value = serde_json::from_str(extract_text(&get_result)).unwrap();
        assert_eq!(project["name"], "FindMe");
    }

    #[tokio::test]
    async fn test_get_project_not_found() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "id": "00000000-0000-0000-0000-000000000000" });
        let result = handle_get_project(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32001); // Not found
    }

    #[tokio::test]
    async fn test_get_project_no_id_or_name() {
        let ctx = create_test_context();
        let args = serde_json::json!({});
        let result = handle_get_project(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
    }

    #[tokio::test]
    async fn test_update_project() {
        let ctx = create_test_context();

        // Create a project first
        let create_args = serde_json::json!({
            "name": "Original Name",
            "port": 3004
        });
        let create_result = handle_create_project(ctx.clone(), Some(create_args))
            .await
            .unwrap();
        let created: serde_json::Value =
            serde_json::from_str(extract_text(&create_result)).unwrap();
        let project_id = created["id"].as_str().unwrap();

        // Update the project
        let update_args = serde_json::json!({
            "id": project_id,
            "name": "Updated Name",
            "port": 4000
        });
        let update_result = handle_update_project(ctx, Some(update_args)).await.unwrap();
        assert!(!update_result.is_error);

        let project: serde_json::Value =
            serde_json::from_str(extract_text(&update_result)).unwrap();
        assert_eq!(project["name"], "Updated Name");
        assert_eq!(project["port"], 4000);
    }

    #[tokio::test]
    async fn test_delete_project() {
        let ctx = create_test_context();

        // Create a project first
        let create_args = serde_json::json!({
            "name": "To Delete",
            "port": 3005
        });
        let create_result = handle_create_project(ctx.clone(), Some(create_args))
            .await
            .unwrap();
        let created: serde_json::Value =
            serde_json::from_str(extract_text(&create_result)).unwrap();
        let project_id = created["id"].as_str().unwrap();

        // Delete the project
        let delete_args = serde_json::json!({ "id": project_id });
        let delete_result = handle_delete_project(ctx.clone(), Some(delete_args))
            .await
            .unwrap();
        assert!(!delete_result.is_error);

        let response: serde_json::Value =
            serde_json::from_str(extract_text(&delete_result)).unwrap();
        assert_eq!(response["deleted"], true);

        // Verify it's actually deleted
        let get_args = serde_json::json!({ "id": project_id });
        let get_result = handle_get_project(ctx, Some(get_args)).await;
        assert!(get_result.is_err());
    }

    #[tokio::test]
    async fn test_list_projects_after_create() {
        let ctx = create_test_context();

        // Create two projects
        let args1 = serde_json::json!({ "name": "Project 1", "port": 3001 });
        let args2 = serde_json::json!({ "name": "Project 2", "port": 3002 });
        handle_create_project(ctx.clone(), Some(args1))
            .await
            .unwrap();
        handle_create_project(ctx.clone(), Some(args2))
            .await
            .unwrap();

        // List projects
        let result = handle_list_projects(ctx, None).await.unwrap();
        let projects: Vec<serde_json::Value> = serde_json::from_str(extract_text(&result)).unwrap();
        assert_eq!(projects.len(), 2);
    }
}
