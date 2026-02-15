//! MCP Tool Handlers
//!
//! This module contains handlers for all MCP tools.

mod endpoints;
mod error_reports;
mod flows;
mod import;
mod projects;
mod requests;

pub use endpoints::*;
pub use error_reports::*;
pub use flows::*;
pub use import::*;
pub use projects::*;
pub use requests::*;

use crate::mcp::tools::ToolRegistry;

/// Register all MCP tool handlers
pub fn register_all_tools(registry: &mut ToolRegistry) {
    // Project tools
    register_project_tools(registry);

    // Endpoint tools
    register_endpoint_tools(registry);

    // Flow tools
    register_flow_tools(registry);

    // Request tools
    register_request_tools(registry);

    // Import/Export tools
    register_import_tools(registry);

    // Error report tools
    register_error_report_tools(registry);
}
