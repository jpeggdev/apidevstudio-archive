//! API Dev Studio Core Library
//!
//! This crate provides shared functionality for both the CLI and GUI applications:
//! - Database operations (SQLite)
//! - Data models (Project, Endpoint, Request, Settings)
//! - HTTP server (Axum-based mock server)
//! - Template engine (Handlebars with fake data)
//! - OpenAPI import functionality
//!
//! # Example
//!
//! ```no_run
//! use apidevstudio_core::{Database, db};
//!
//! let conn = db::initialize().expect("Failed to initialize database");
//! let database = Database::new(conn);
//!
//! let project = database.create_project(
//!     "My API".to_string(),
//!     3001,
//!     "".to_string()
//! ).expect("Failed to create project");
//! ```
//!
//! # Running a Server
//!
//! ```no_run
//! use apidevstudio_core::server::{Server, ServerConfig};
//! use std::path::Path;
//!
//! #[tokio::main]
//! async fn main() {
//!     let server = Server::from_json_files(Path::new("./my-api"))
//!         .expect("Failed to load project");
//!     let handle = server.start().await.expect("Failed to start server");
//!     println!("Server running on port {}", handle.port);
//! }
//! ```

/// Version of the core library
pub const VERSION: &str = env!("CARGO_PKG_VERSION");

pub mod utils;

#[path = "db/db.rs"]
pub mod db;

#[path = "models/models.rs"]
pub mod models;

#[path = "import/import.rs"]
pub mod import;

#[path = "server/server.rs"]
pub mod server;

#[path = "template/template.rs"]
pub mod template;

#[path = "mcp/mcp.rs"]
pub mod mcp;

#[path = "validation/validation.rs"]
pub mod validation;

#[path = "export/export.rs"]
pub mod export;

#[path = "tls/tls.rs"]
pub mod tls;

// Re-exports for convenience
#[cfg(any(test, feature = "test-utils"))]
pub use db::initialize_in_memory;
pub use db::{
    get_db_path, initialize, suggest_port, validate_endpoint_path, validate_port, validate_uuid,
    Database, DbError,
};
pub use db::{get_local_db_path, initialize_local, LocalDatabase};
pub use db::{DEFAULT_MCP_PORT, DEFAULT_PORT, PORT_MAX, PORT_MIN};
pub use export::{
    export_project, ArchiveManifest, ArchivePreview, ConflictResolution, ExportError, ExportFormat,
    ExportResult, ImportError, OpenApiExporter, ProjectExportOptions, ProjectExportResult,
    ProjectImportOptions, ProjectImportResult,
};
pub use import::{
    convert_to_endpoints, parse_openapi_content, parse_openapi_spec, ParsedMethod, ParsedPath,
    ParsedResponse, ParsedSpec,
};
pub use import::{fetch_openapi_from_url, is_url, FetchError, FetchOptions};
pub use import::{import_project, preview_project_archive};
pub use mcp::logging::{
    get_log_dir, get_secure_log_path, LogEntry, LogResult, McpLogger, RingBuffer,
};
pub use mcp::transport::{
    ConnectionInfo, HttpServerHandle, HttpTransport, HttpTransportConfig, HttpTransportError,
    HttpTransportState, SseEvent,
};
pub use mcp::{HttpRunResult, LoggingMode, McpConfig, McpServer};
pub use models::*;
pub use server::{Server, ServerConfig, ServerError, ServerHandle};
pub use template::{
    process_template, process_template_with_strict, TemplateContext, TemplateEngine, TemplateError,
};
pub use tls::{
    generate_self_signed_cert, get_certs_dir, get_trust_instructions, load_or_generate_cert,
    load_rustls_config, CertificateError, CertificateInfo, TrustInstructions,
};
pub use validation::{is_private_ip, validate_url_not_private, SsrfError, ValidatedUrl};
pub use validation::{
    validate_request, CheckType, ContractSummary, RequestData, ValidationCheck, ValidationResult,
    ValidationStatus,
};

#[path = "error_reporting/error_reporting.rs"]
pub mod error_reporting;
