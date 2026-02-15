//! MCP Tool Registry
//!
//! Manages tool registration and dispatch for the MCP server.

use crate::mcp::protocol::{CallToolResult, JsonRpcError, McpToolDefinition};
use crate::{Database, LocalDatabase};
use serde_json::Value;
use std::collections::HashMap;
use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;

/// Context passed to tool handlers
pub struct ToolContext {
    /// Main database (project.db - shareable data)
    pub db: Database,
    /// Local database (local.db - sensitive data like requests/recordings)
    pub local_db: LocalDatabase,
}

/// Type alias for async tool handler function
pub type ToolHandler = Box<
    dyn Fn(
            Arc<ToolContext>,
            Option<Value>,
        ) -> Pin<Box<dyn Future<Output = Result<CallToolResult, JsonRpcError>> + Send>>
        + Send
        + Sync,
>;

/// A registered tool with its definition and handler
pub struct RegisteredTool {
    pub definition: McpToolDefinition,
    pub handler: ToolHandler,
}

/// Tool registry for managing MCP tools
pub struct ToolRegistry {
    tools: HashMap<String, RegisteredTool>,
}

impl ToolRegistry {
    pub fn new() -> Self {
        Self {
            tools: HashMap::new(),
        }
    }

    /// Register a tool with its handler
    pub fn register<F, Fut>(&mut self, definition: McpToolDefinition, handler: F)
    where
        F: Fn(Arc<ToolContext>, Option<Value>) -> Fut + Send + Sync + 'static,
        Fut: Future<Output = Result<CallToolResult, JsonRpcError>> + Send + 'static,
    {
        let name = definition.name.clone();
        self.tools.insert(
            name,
            RegisteredTool {
                definition,
                handler: Box::new(move |ctx, args| Box::pin(handler(ctx, args))),
            },
        );
    }

    /// Get a tool by name
    pub fn get(&self, name: &str) -> Option<&RegisteredTool> {
        self.tools.get(name)
    }

    /// List all registered tools
    pub fn list(&self) -> Vec<&McpToolDefinition> {
        self.tools.values().map(|t| &t.definition).collect()
    }

    /// Dispatch a tool call
    pub async fn dispatch(
        &self,
        ctx: Arc<ToolContext>,
        name: &str,
        arguments: Option<Value>,
    ) -> Result<CallToolResult, JsonRpcError> {
        let tool = self
            .tools
            .get(name)
            .ok_or_else(|| JsonRpcError::method_not_found(name))?;

        (tool.handler)(ctx, arguments).await
    }
}

impl Default for ToolRegistry {
    fn default() -> Self {
        Self::new()
    }
}

/// Helper macro to create a JSON schema for tool parameters
#[macro_export]
macro_rules! tool_schema {
    // Empty schema
    () => {
        serde_json::json!({
            "type": "object",
            "properties": {},
            "required": []
        })
    };
    // Schema with properties
    (
        $(
            $name:ident : $type:tt $([ required ])? $([ $desc:literal ])?
        ),* $(,)?
    ) => {{
        let mut properties = serde_json::Map::new();
        let mut required = Vec::new();

        $(
            let prop = tool_schema!(@prop $type $(, $desc)?);
            properties.insert(stringify!($name).to_string(), prop);

            $(
                // If [required] is present, add to required array
                let _ = stringify!($name);
                required.push(serde_json::Value::String(stringify!($name).to_string()));
                let _ = "required"; // Consume the required marker
            )?
        )*

        serde_json::json!({
            "type": "object",
            "properties": properties,
            "required": required
        })
    }};
    // Property type helpers
    (@prop string) => {
        serde_json::json!({"type": "string"})
    };
    (@prop string, $desc:literal) => {
        serde_json::json!({"type": "string", "description": $desc})
    };
    (@prop number) => {
        serde_json::json!({"type": "number"})
    };
    (@prop number, $desc:literal) => {
        serde_json::json!({"type": "number", "description": $desc})
    };
    (@prop integer) => {
        serde_json::json!({"type": "integer"})
    };
    (@prop integer, $desc:literal) => {
        serde_json::json!({"type": "integer", "description": $desc})
    };
    (@prop boolean) => {
        serde_json::json!({"type": "boolean"})
    };
    (@prop boolean, $desc:literal) => {
        serde_json::json!({"type": "boolean", "description": $desc})
    };
    (@prop array) => {
        serde_json::json!({"type": "array"})
    };
    (@prop array, $desc:literal) => {
        serde_json::json!({"type": "array", "description": $desc})
    };
    (@prop object) => {
        serde_json::json!({"type": "object"})
    };
    (@prop object, $desc:literal) => {
        serde_json::json!({"type": "object", "description": $desc})
    };
}

pub use tool_schema;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_tool_schema_empty() {
        let schema = tool_schema!();
        assert_eq!(schema["type"], "object");
        assert!(schema["properties"].as_object().unwrap().is_empty());
    }

    #[test]
    fn test_registry_list() {
        let mut registry = ToolRegistry::new();

        registry.register(
            McpToolDefinition::new("test_tool", "A test tool", tool_schema!()),
            |_ctx, _args| async move {
                Ok(CallToolResult::success(serde_json::json!({"status": "ok"})))
            },
        );

        let tools = registry.list();
        assert_eq!(tools.len(), 1);
        assert_eq!(tools[0].name, "test_tool");
    }
}
