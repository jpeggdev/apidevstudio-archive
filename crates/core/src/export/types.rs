//! Types for project export/import

use serde::{Deserialize, Serialize};

/// Archive manifest - stored as manifest.json in the ZIP
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArchiveManifest {
    /// Format version (e.g., "1.0")
    pub version: String,
    /// App version that created this archive
    pub app_version: String,
    /// ISO 8601 timestamp of export
    pub exported_at: String,
    /// Project name
    pub project_name: String,
    /// Whether request history is included
    pub includes_requests: bool,
    /// Whether recordings are included
    pub includes_recordings: bool,
    /// Number of endpoints
    pub endpoint_count: usize,
    /// Number of recordings
    pub recording_count: usize,
}

impl ArchiveManifest {
    pub const CURRENT_VERSION: &'static str = "1.0";
}

/// Options for exporting a project
#[derive(Debug, Clone, Default)]
pub struct ProjectExportOptions {
    /// Include proxy recordings (default: true)
    pub include_recordings: bool,
    /// Include request history - contains sensitive data (default: false)
    pub include_requests: bool,
}

/// Preview of an archive before import
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArchivePreview {
    /// The manifest from the archive
    pub manifest: ArchiveManifest,
    /// Whether a project with this name already exists
    pub name_conflict: bool,
    /// ID of existing project with same name (if any)
    pub existing_project_id: Option<String>,
}

/// Options for importing a project
#[derive(Debug, Clone)]
pub struct ProjectImportOptions {
    /// How to handle name conflicts
    pub conflict_resolution: ConflictResolution,
}

/// How to resolve name conflicts during import
#[derive(Debug, Clone)]
pub enum ConflictResolution {
    /// Create new project with modified name (e.g., "My API (2)")
    CreateNew,
    /// Replace the existing project entirely
    ReplaceExisting { project_id: String },
}

/// Result of a successful project export
#[derive(Debug, Clone, Serialize)]
pub struct ProjectExportResult {
    /// Number of endpoints exported
    pub endpoint_count: usize,
    /// Number of recordings exported
    pub recording_count: usize,
    /// Number of requests exported (0 if not included)
    pub request_count: usize,
    /// Size of the archive in bytes
    pub archive_size: usize,
}

/// Result of a successful project import
#[derive(Debug, Clone, Serialize)]
pub struct ProjectImportResult {
    /// ID of the imported project
    pub project_id: String,
    /// Name of the imported project
    pub project_name: String,
    /// Number of endpoints imported
    pub endpoint_count: usize,
    /// Number of recordings imported
    pub recording_count: usize,
    /// Number of requests imported
    pub request_count: usize,
    /// Any warnings during import
    pub warnings: Vec<String>,
}

/// Errors that can occur during export
#[derive(Debug, thiserror::Error)]
pub enum ExportError {
    #[error("Project not found: {0}")]
    ProjectNotFound(String),
    #[error("Failed to serialize data: {0}")]
    Serialization(#[from] serde_json::Error),
    #[error("Failed to create archive: {0}")]
    Zip(#[from] zip::result::ZipError),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Database error: {0}")]
    Database(String),
}

/// Errors that can occur during import
#[derive(Debug, thiserror::Error)]
pub enum ImportError {
    #[error("Invalid archive: {0}")]
    InvalidArchive(String),
    #[error("Missing manifest.json")]
    MissingManifest,
    #[error("Unsupported archive version: {0}. Please update API Dev Studio.")]
    UnsupportedVersion(String),
    #[error("Failed to parse data: {0}")]
    Deserialization(#[from] serde_json::Error),
    #[error("Failed to read archive: {0}")]
    Zip(#[from] zip::result::ZipError),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Database error: {0}")]
    Database(String),
}
