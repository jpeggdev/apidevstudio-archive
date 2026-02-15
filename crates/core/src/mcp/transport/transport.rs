//! MCP Transport Layer
//!
//! This module contains transport implementations for the MCP server.
//!
//! Security: Only HTTP transport is supported, bound to localhost only.
//! stdio transport has been removed to simplify the architecture.

mod http;

pub use http::{
    ConnectionInfo, HttpServerHandle, HttpTransport, HttpTransportConfig, HttpTransportError,
    HttpTransportState, SseEvent,
};
