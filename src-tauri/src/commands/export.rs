use apidevstudio_core::{
    export_project as core_export_project, validate_uuid, Database, ExportFormat, LocalDatabase,
    OpenApiExporter, ProjectExportOptions as CoreExportOptions,
};
use serde::{Deserialize, Serialize};
use std::fs;
use tauri::State;

/// Configuration for OpenAPI export
#[derive(Debug, Clone, Deserialize)]
#[allow(non_snake_case)]
pub struct OpenApiExportConfig {
    pub projectId: String,
    pub format: String,
    pub filePath: String,
}

/// Result of OpenAPI export operation
#[derive(Debug, Clone, Serialize)]
#[allow(non_snake_case)]
pub struct OpenApiExportResult {
    pub success: bool,
    pub endpointCount: usize,
    pub filePath: String,
    pub warnings: Vec<String>,
}

/// Export project endpoints to OpenAPI specification
#[tauri::command]
pub async fn export_openapi_spec(
    config: OpenApiExportConfig,
    db: State<'_, Database>,
) -> Result<OpenApiExportResult, String> {
    use crate::utils::validate_file_path;

    validate_uuid(&config.projectId)?;
    validate_file_path(&config.filePath)?;

    // Check Pro license - export is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Export is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Get project
    let project = db
        .get_project(&config.projectId)
        .map_err(|e| format!("Failed to get project: {}", e))?;

    // Get endpoints
    let endpoints = db
        .get_endpoints(&config.projectId)
        .map_err(|e| format!("Failed to get endpoints: {}", e))?;

    let endpoint_count = endpoints
        .iter()
        .filter(|e| matches!(e.endpoint_type, apidevstudio_core::EndpointType::Mock))
        .count();

    // Determine format from config or file extension
    let format = match config.format.to_lowercase().as_str() {
        "yaml" | "yml" => ExportFormat::Yaml,
        _ => ExportFormat::Json,
    };

    // Generate spec
    let spec_string = OpenApiExporter::export(&project, endpoints, format)
        .map_err(|e| format!("Failed to generate OpenAPI spec: {}", e))?;

    // Write to file
    fs::write(&config.filePath, &spec_string)
        .map_err(|e| format!("Failed to write file: {}", e))?;

    Ok(OpenApiExportResult {
        success: true,
        endpointCount: endpoint_count,
        filePath: config.filePath,
        warnings: vec![],
    })
}

/// Generate OpenAPI spec as a string (for preview without saving)
#[tauri::command]
#[allow(non_snake_case)]
pub async fn generate_openapi_preview(
    projectId: String,
    format: String,
    db: State<'_, Database>,
) -> Result<String, String> {
    validate_uuid(&projectId)?;

    // Get project
    let project = db
        .get_project(&projectId)
        .map_err(|e| format!("Failed to get project: {}", e))?;

    // Get endpoints
    let endpoints = db
        .get_endpoints(&projectId)
        .map_err(|e| format!("Failed to get endpoints: {}", e))?;

    // Determine format
    let format = match format.to_lowercase().as_str() {
        "yaml" | "yml" => ExportFormat::Yaml,
        _ => ExportFormat::Json,
    };

    // Generate spec
    OpenApiExporter::export(&project, endpoints, format)
        .map_err(|e| format!("Failed to generate OpenAPI spec: {}", e))
}

// ============================================================================
// Project Archive Export
// ============================================================================

/// Options for project export (from frontend)
#[derive(Debug, Clone, Deserialize)]
#[allow(non_snake_case)]
pub struct ProjectExportConfig {
    pub projectId: String,
    pub includeRecordings: bool,
    pub includeRequests: bool,
    pub filePath: String,
}

/// Configuration for writing text content to a file
#[derive(Debug, Clone, Deserialize)]
#[allow(non_snake_case)]
pub struct WriteFileConfig {
    pub filePath: String,
    pub content: String,
}

/// Result of write file operation
#[derive(Debug, Clone, Serialize)]
pub struct WriteFileResult {
    pub success: bool,
    pub filename: String,
}

/// Read text content from a file
#[tauri::command]
pub async fn read_text_file(file_path: String) -> Result<String, String> {
    use crate::utils::validate_file_path;

    validate_file_path(&file_path)?;

    fs::read_to_string(&file_path).map_err(|e| format!("Failed to read file: {}", e))
}

/// Write text content to a file (for request exports, etc.)
#[tauri::command]
pub async fn write_text_file(
    config: WriteFileConfig,
    db: State<'_, Database>,
) -> Result<WriteFileResult, String> {
    use crate::utils::validate_file_path;
    use std::path::Path;

    // Validate path to prevent path traversal attacks
    validate_file_path(&config.filePath)?;

    // Check Pro license - export is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Export is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Extract filename from path
    let filename = Path::new(&config.filePath)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("export")
        .to_string();

    // Write content to file
    fs::write(&config.filePath, &config.content)
        .map_err(|e| format!("Failed to write file: {}", e))?;

    Ok(WriteFileResult {
        success: true,
        filename,
    })
}

/// Result of project export
#[derive(Debug, Clone, Serialize)]
#[allow(non_snake_case)]
pub struct ProjectExportResultDto {
    pub success: bool,
    pub endpointCount: usize,
    pub recordingCount: usize,
    pub requestCount: usize,
    pub filePath: String,
    pub archiveSize: usize,
}

/// Export project to .apidev.zip file
#[tauri::command]
pub async fn export_project_archive(
    config: ProjectExportConfig,
    db: State<'_, Database>,
    local_db: State<'_, LocalDatabase>,
) -> Result<ProjectExportResultDto, String> {
    use crate::utils::validate_file_path;

    validate_uuid(&config.projectId)?;
    validate_file_path(&config.filePath)?;

    // Check Pro license - export is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Export is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    let options = CoreExportOptions {
        include_recordings: config.includeRecordings,
        include_requests: config.includeRequests,
    };

    let (archive_bytes, result) = core_export_project(&db, &local_db, &config.projectId, options)
        .map_err(|e| e.to_string())?;

    // Write to file
    fs::write(&config.filePath, &archive_bytes)
        .map_err(|e| format!("Failed to write file: {}", e))?;

    Ok(ProjectExportResultDto {
        success: true,
        endpointCount: result.endpoint_count,
        recordingCount: result.recording_count,
        requestCount: result.request_count,
        filePath: config.filePath,
        archiveSize: result.archive_size,
    })
}

// ============================================================================
// Docker Export
// ============================================================================

/// Configuration for Docker export
#[derive(Debug, Clone, Deserialize)]
#[allow(non_snake_case)]
pub struct DockerExportConfig {
    pub projectId: String,
    pub directoryPath: String,
    pub files: Vec<DockerExportFile>,
}

/// A single file to write during Docker export
#[derive(Debug, Clone, Deserialize)]
pub struct DockerExportFile {
    pub filename: String,
    pub content: String,
}

/// Result of Docker export operation
#[derive(Debug, Clone, Serialize)]
#[allow(non_snake_case)]
pub struct DockerExportResult {
    pub success: bool,
    pub fileCount: usize,
    pub directoryPath: String,
}

/// Export Docker deployment package (multiple files to a directory)
#[tauri::command]
pub async fn export_docker_package(
    config: DockerExportConfig,
    db: State<'_, Database>,
) -> Result<DockerExportResult, String> {
    use std::path::Path;

    validate_uuid(&config.projectId)?;

    // Validate directory path
    if config.directoryPath.is_empty() {
        return Err("Directory path cannot be empty".to_string());
    }
    if config.directoryPath.contains('\0') {
        return Err("Invalid directory path: contains null byte".to_string());
    }

    // Check Pro license
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Export is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Validate filenames (no path traversal)
    for file in &config.files {
        if file.filename.is_empty() {
            return Err("Filename cannot be empty".to_string());
        }
        if file.filename.contains("..") || file.filename.contains('/') || file.filename.contains('\\') {
            return Err(format!("Invalid filename: {}", file.filename));
        }
    }

    // Create output directory
    let dir_path = Path::new(&config.directoryPath);
    fs::create_dir_all(dir_path)
        .map_err(|e| format!("Failed to create directory: {}", e))?;

    // Write each file
    let file_count = config.files.len();
    for file in &config.files {
        let file_path = dir_path.join(&file.filename);
        fs::write(&file_path, &file.content)
            .map_err(|e| format!("Failed to write {}: {}", file.filename, e))?;
    }

    Ok(DockerExportResult {
        success: true,
        fileCount: file_count,
        directoryPath: config.directoryPath,
    })
}
