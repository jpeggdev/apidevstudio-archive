//! Import/Export Tool Handlers

use crate::import::{convert_to_endpoints, fetch_openapi_from_url, is_url, parse_openapi_content};
use crate::mcp::protocol::{CallToolResult, JsonRpcError, McpToolDefinition};
use crate::mcp::tools::{ToolContext, ToolRegistry};
use crate::models::RequestFilters;
use crate::utils::Pipe;
use serde::Deserialize;
use serde_json::Value;
use std::path::Path;
use std::sync::Arc;

/// Escape a field for CSV output (RFC 4180 compliant)
fn escape_csv_field(field: &str) -> String {
    if field.contains(',') || field.contains('"') || field.contains('\n') || field.contains('\r') {
        // Escape double quotes by doubling them, then wrap in quotes
        format!("\"{}\"", field.replace('"', "\"\""))
    } else {
        field.to_string()
    }
}

/// Register all import/export-related tools
pub fn register_import_tools(registry: &mut ToolRegistry) {
    // import_openapi
    registry.register(
        McpToolDefinition::new(
            "import_openapi",
            "Import endpoints from an OpenAPI specification file or URL",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "project_id": {"type": "string", "description": "Project ID to import into"},
                    "source": {"type": "string", "description": "Path to OpenAPI spec file (YAML or JSON) or URL (http/https)"},
                    "overwrite": {"type": "boolean", "description": "Whether to overwrite existing endpoints with same path/method"}
                },
                "required": ["project_id", "source"]
            }),
        ),
        handle_import_openapi,
    );

    // export_requests
    registry.register(
        McpToolDefinition::new(
            "export_requests",
            "Export captured requests to JSON or CSV format",
            serde_json::json!({
                "type": "object",
                "properties": {
                    "project_id": {"type": "string", "description": "Project ID"},
                    "format": {"type": "string", "description": "Export format: json or csv"},
                    "method": {"type": "string", "description": "Filter by HTTP method"},
                    "starred_only": {"type": "boolean", "description": "Only export starred requests"},
                    "limit": {"type": "integer", "description": "Maximum number of requests to export"}
                },
                "required": ["project_id", "format"]
            }),
        ),
        handle_export_requests,
    );
}

#[derive(Deserialize)]
struct ImportOpenApiArgs {
    project_id: String,
    source: String,
    overwrite: Option<bool>,
}

async fn handle_import_openapi(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: ImportOpenApiArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    // Determine if source is a URL or file path
    let content = if is_url(&args.source) {
        // Fetch from URL
        fetch_openapi_from_url(&args.source, None)
            .await
            .map_err(|e| JsonRpcError::internal_error(format!("Failed to fetch URL: {}", e)))?
    } else {
        // Read from file
        let path = Path::new(&args.source);
        if !path.exists() {
            return Err(JsonRpcError::invalid_params(format!(
                "File not found: {}",
                args.source
            )));
        }
        std::fs::read_to_string(path)
            .map_err(|e| JsonRpcError::internal_error(format!("Failed to read file: {}", e)))?
    };

    // Security: Validate that the content is a valid OpenAPI spec before processing.
    // This prevents using the import tool as a generic file reader (CRIT-05).
    let spec = parse_openapi_content(&content).map_err(|e| JsonRpcError::internal_error(e))?;

    // Convert to endpoints
    let new_endpoints = convert_to_endpoints(&spec, &args.project_id)
        .map_err(|e| JsonRpcError::internal_error(format!("Failed to convert spec: {}", e)))?;

    let overwrite = args.overwrite.unwrap_or(false);
    let mut created = 0;
    let mut updated = 0;
    let mut skipped = 0;

    for new_endpoint in new_endpoints {
        // Check if endpoint already exists
        let existing = ctx
            .db
            .find_endpoint_by_method_path(
                &args.project_id,
                &new_endpoint.method,
                &new_endpoint.path,
            )
            .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

        match existing {
            Some(existing_endpoint) if overwrite => {
                // Update existing endpoint
                let update_data = crate::models::UpdateEndpointData {
                    name: Some(new_endpoint.name.clone()),
                    config: Some(new_endpoint.config.clone()),
                    ..Default::default()
                };
                ctx.db
                    .update_endpoint(&existing_endpoint.id, update_data)
                    .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;
                updated += 1;
            }
            Some(_) => {
                skipped += 1;
            }
            None => {
                ctx.db
                    .create_endpoint(new_endpoint)
                    .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;
                created += 1;
            }
        }
    }

    Ok(CallToolResult::success(serde_json::json!({
        "title": spec.title,
        "version": spec.version,
        "created": created,
        "updated": updated,
        "skipped": skipped,
        "total": created + updated + skipped
    })))
}

#[derive(Deserialize)]
struct ExportRequestsArgs {
    project_id: String,
    format: String,
    method: Option<String>,
    starred_only: Option<bool>,
    limit: Option<usize>,
}

async fn handle_export_requests(
    ctx: Arc<ToolContext>,
    args: Option<Value>,
) -> Result<CallToolResult, JsonRpcError> {
    let args: ExportRequestsArgs = args
        .ok_or_else(|| JsonRpcError::invalid_params("Missing arguments"))?
        .pipe(serde_json::from_value)
        .map_err(|e| JsonRpcError::invalid_params(e.to_string()))?;

    let filters = RequestFilters {
        method: args.method,
        status_code: None,
        starred_only: args.starred_only.unwrap_or(false),
        limit: args.limit.unwrap_or(1000),
    };

    let requests = ctx
        .local_db
        .get_requests(&args.project_id, filters)
        .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;

    match args.format.to_lowercase().as_str() {
        "json" => {
            let json = serde_json::to_string_pretty(&requests)
                .map_err(|e| JsonRpcError::internal_error(e.to_string()))?;
            Ok(CallToolResult::success(serde_json::json!({
                "format": "json",
                "count": requests.len(),
                "data": json
            })))
        }
        "csv" => {
            let mut csv =
                String::from("id,method,path,status_code,duration,timestamp,is_starred\n");
            for req in &requests {
                csv.push_str(&format!(
                    "{},{},{},{},{},{},{}\n",
                    escape_csv_field(&req.id),
                    escape_csv_field(&req.method),
                    escape_csv_field(&req.path),
                    req.status_code,
                    req.duration,
                    escape_csv_field(&req.timestamp),
                    req.is_starred
                ));
            }
            Ok(CallToolResult::success(serde_json::json!({
                "format": "csv",
                "count": requests.len(),
                "data": csv
            })))
        }
        other => Err(JsonRpcError::invalid_params(format!(
            "Invalid format: {}. Use 'json' or 'csv'",
            other
        ))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{initialize_in_memory, initialize_local_in_memory};
    use crate::mcp::protocol::ToolContent;
    use crate::mcp::tools::ToolRegistry;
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

    #[test]
    fn test_register_import_tools() {
        let mut registry = ToolRegistry::new();
        register_import_tools(&mut registry);

        // Verify both import/export tools are registered
        assert!(registry.get("import_openapi").is_some());
        assert!(registry.get("export_requests").is_some());

        let tools = registry.list();
        assert_eq!(tools.len(), 2);
    }

    #[test]
    fn test_register_import_tools_definitions() {
        let mut registry = ToolRegistry::new();
        register_import_tools(&mut registry);

        let import_tool = registry.get("import_openapi").unwrap();
        assert_eq!(import_tool.definition.name, "import_openapi");
        assert!(!import_tool.definition.description.is_empty());

        let export_tool = registry.get("export_requests").unwrap();
        assert_eq!(export_tool.definition.name, "export_requests");
        assert!(!export_tool.definition.description.is_empty());
    }

    #[tokio::test]
    async fn test_import_openapi_missing_args() {
        let ctx = create_test_context();
        let result = handle_import_openapi(ctx, None).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
    }

    #[tokio::test]
    async fn test_import_openapi_missing_required_fields() {
        let ctx = create_test_context();
        // Missing project_id and source
        let args = serde_json::json!({});
        let result = handle_import_openapi(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params (deserialization failure)
    }

    #[tokio::test]
    async fn test_import_openapi_missing_source() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "project_id": "00000000-0000-0000-0000-000000000000" });
        let result = handle_import_openapi(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
    }

    #[tokio::test]
    async fn test_import_openapi_file_not_found() {
        let ctx = create_test_context();
        let args = serde_json::json!({
            "project_id": "00000000-0000-0000-0000-000000000000",
            "source": "/nonexistent/path/to/spec.yaml"
        });
        let result = handle_import_openapi(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params (file not found)
        assert!(err.message.contains("File not found"));
    }

    #[tokio::test]
    async fn test_export_requests_missing_args() {
        let ctx = create_test_context();
        let result = handle_export_requests(ctx, None).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
    }

    #[tokio::test]
    async fn test_export_requests_missing_format() {
        let ctx = create_test_context();
        let args = serde_json::json!({ "project_id": "00000000-0000-0000-0000-000000000000" });
        let result = handle_export_requests(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params (missing format)
    }

    #[tokio::test]
    async fn test_export_requests_invalid_format() {
        let ctx = create_test_context();
        let project = ctx
            .db
            .create_project("Test Project".to_string(), 3001, String::new())
            .expect("Failed to create project");

        let args = serde_json::json!({
            "project_id": project.id,
            "format": "xml"
        });
        let result = handle_export_requests(ctx, Some(args)).await;
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert_eq!(err.code, -32602); // Invalid params
        assert!(err.message.contains("Invalid format"));
    }

    #[tokio::test]
    async fn test_export_requests_json_empty() {
        let ctx = create_test_context();
        let project = ctx
            .db
            .create_project("Test Project".to_string(), 3001, String::new())
            .expect("Failed to create project");

        let args = serde_json::json!({
            "project_id": project.id,
            "format": "json"
        });
        let result = handle_export_requests(ctx, Some(args)).await.unwrap();
        assert!(!result.is_error);
        let response: serde_json::Value = serde_json::from_str(extract_text(&result)).unwrap();
        assert_eq!(response["format"], "json");
        assert_eq!(response["count"], 0);
    }

    #[tokio::test]
    async fn test_export_requests_csv_empty() {
        let ctx = create_test_context();
        let project = ctx
            .db
            .create_project("Test Project".to_string(), 3001, String::new())
            .expect("Failed to create project");

        let args = serde_json::json!({
            "project_id": project.id,
            "format": "csv"
        });
        let result = handle_export_requests(ctx, Some(args)).await.unwrap();
        assert!(!result.is_error);
        let response: serde_json::Value = serde_json::from_str(extract_text(&result)).unwrap();
        assert_eq!(response["format"], "csv");
        assert_eq!(response["count"], 0);
        // CSV should at least contain the header row
        let data = response["data"].as_str().unwrap();
        assert!(data.starts_with("id,method,path,status_code,duration,timestamp,is_starred"));
    }

    #[test]
    fn test_escape_csv_field_plain() {
        assert_eq!(escape_csv_field("hello"), "hello");
    }

    #[test]
    fn test_escape_csv_field_with_comma() {
        assert_eq!(escape_csv_field("hello,world"), "\"hello,world\"");
    }

    #[test]
    fn test_escape_csv_field_with_quotes() {
        assert_eq!(escape_csv_field("say \"hi\""), "\"say \"\"hi\"\"\"");
    }

    #[test]
    fn test_escape_csv_field_with_newline() {
        assert_eq!(escape_csv_field("line1\nline2"), "\"line1\nline2\"");
    }

    #[test]
    fn test_escape_csv_field_with_carriage_return() {
        assert_eq!(escape_csv_field("line1\rline2"), "\"line1\rline2\"");
    }

    #[test]
    fn test_escape_csv_field_empty() {
        assert_eq!(escape_csv_field(""), "");
    }
}
