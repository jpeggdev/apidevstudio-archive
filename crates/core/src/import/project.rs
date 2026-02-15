//! Project import functionality

use std::io::{Cursor, Read};
use uuid::Uuid;
use zip::ZipArchive;

use crate::db::{Database, LocalDatabase};
use crate::export::{
    ArchiveManifest, ArchivePreview, ConflictResolution, ImportError, ProjectImportOptions,
    ProjectImportResult,
};
use crate::models::ProjectSettings;

/// Preview a project archive before importing
pub fn preview_project_archive(db: &Database, data: &[u8]) -> Result<ArchivePreview, ImportError> {
    let reader = Cursor::new(data);
    let mut zip = ZipArchive::new(reader)?;

    // Read manifest
    let manifest = read_manifest(&mut zip)?;

    // Check for version compatibility
    if !is_version_supported(&manifest.version) {
        return Err(ImportError::UnsupportedVersion(manifest.version));
    }

    // Check for name conflict
    let existing = db
        .get_all_projects()
        .map_err(|e| ImportError::Database(e.to_string()))?
        .into_iter()
        .find(|p| p.name == manifest.project_name);

    Ok(ArchivePreview {
        manifest,
        name_conflict: existing.is_some(),
        existing_project_id: existing.map(|p| p.id),
    })
}

/// Import a project from a ZIP archive
pub fn import_project(
    db: &Database,
    _local_db: &LocalDatabase,
    data: &[u8],
    options: ProjectImportOptions,
) -> Result<ProjectImportResult, ImportError> {
    let reader = Cursor::new(data);
    let mut zip = ZipArchive::new(reader)?;

    // Read manifest
    let manifest = read_manifest(&mut zip)?;

    // Check version
    if !is_version_supported(&manifest.version) {
        return Err(ImportError::UnsupportedVersion(manifest.version));
    }

    // Handle conflict resolution
    let project_name = match &options.conflict_resolution {
        ConflictResolution::CreateNew => generate_unique_name(db, &manifest.project_name)?,
        ConflictResolution::ReplaceExisting { project_id } => {
            // Delete existing project
            db.delete_project(project_id)
                .map_err(|e| ImportError::Database(e.to_string()))?;
            manifest.project_name.clone()
        }
    };

    // Read project data
    let project_data = read_project_data(&mut zip)?;

    // Create project
    let project = db
        .create_project(
            project_name.clone(),
            project_data.port,
            String::new(), // path will be set by user later
        )
        .map_err(|e| ImportError::Database(e.to_string()))?;

    // Update project settings
    db.update_project(
        &project.id,
        crate::models::UpdateProjectData {
            description: project_data.description,
            settings: Some(project_data.settings),
            ..Default::default()
        },
    )
    .map_err(|e| ImportError::Database(e.to_string()))?;

    // Import endpoints
    let mut endpoint_count = 0;
    let mut warnings = Vec::new();

    let endpoint_index = read_endpoint_index(&mut zip)?;
    for entry in endpoint_index {
        match read_endpoint(&mut zip, &entry.id) {
            Ok(endpoint_data) => {
                let new_endpoint = crate::models::NewEndpoint {
                    project_id: project.id.clone(),
                    endpoint_type: endpoint_data.endpoint_type,
                    name: endpoint_data.name,
                    path: endpoint_data.path,
                    method: endpoint_data.method,
                    config: endpoint_data.config,
                    operation_id: endpoint_data.operation_id,
                };
                if db.create_endpoint(new_endpoint).is_ok() {
                    endpoint_count += 1;
                } else {
                    warnings.push(format!("Failed to import endpoint: {}", entry.name));
                }
            }
            Err(e) => {
                warnings.push(format!("Failed to read endpoint {}: {}", entry.id, e));
            }
        }
    }

    // Import recordings if present
    let recording_count = 0;
    if manifest.includes_recordings && manifest.recording_count > 0 {
        // Note: Recordings need endpoint_id mapping which is complex
        // For v1, we skip recording import - they can be re-recorded
        warnings.push("Recording import not yet supported - recordings skipped".to_string());
    }

    // Import requests if present
    let request_count = 0;
    if manifest.includes_requests {
        // Note: Request import not yet supported in v1
        warnings.push("Request history import not yet supported - requests skipped".to_string());
    }

    Ok(ProjectImportResult {
        project_id: project.id,
        project_name,
        endpoint_count,
        recording_count,
        request_count,
        warnings,
    })
}

fn read_manifest<R: Read + std::io::Seek>(
    zip: &mut ZipArchive<R>,
) -> Result<ArchiveManifest, ImportError> {
    let mut file = zip
        .by_name("manifest.json")
        .map_err(|_| ImportError::MissingManifest)?;
    let mut contents = String::new();
    file.read_to_string(&mut contents)?;
    Ok(serde_json::from_str(&contents)?)
}

fn is_version_supported(version: &str) -> bool {
    // Support version 1.x
    version.starts_with("1.")
}

fn generate_unique_name(db: &Database, base_name: &str) -> Result<String, ImportError> {
    let projects = db
        .get_all_projects()
        .map_err(|e| ImportError::Database(e.to_string()))?;

    let existing_names: Vec<&str> = projects.iter().map(|p| p.name.as_str()).collect();

    if !existing_names.contains(&base_name) {
        return Ok(base_name.to_string());
    }

    for i in 2..100 {
        let candidate = format!("{} ({})", base_name, i);
        if !existing_names.contains(&candidate.as_str()) {
            return Ok(candidate);
        }
    }

    // Fallback with UUID
    Ok(format!(
        "{} ({})",
        base_name,
        &Uuid::new_v4().to_string()[..8]
    ))
}

#[derive(serde::Deserialize)]
struct ProjectImportData {
    #[allow(dead_code)]
    name: String,
    description: Option<String>,
    port: u16,
    settings: ProjectSettings,
}

fn read_project_data<R: Read + std::io::Seek>(
    zip: &mut ZipArchive<R>,
) -> Result<ProjectImportData, ImportError> {
    let mut file = zip
        .by_name("project.json")
        .map_err(|_| ImportError::InvalidArchive("Missing project.json".to_string()))?;
    let mut contents = String::new();
    file.read_to_string(&mut contents)?;
    Ok(serde_json::from_str(&contents)?)
}

#[derive(serde::Deserialize)]
struct EndpointIndexEntry {
    id: String,
    name: String,
    #[allow(dead_code)]
    method: String,
    #[allow(dead_code)]
    path: String,
}

fn read_endpoint_index<R: Read + std::io::Seek>(
    zip: &mut ZipArchive<R>,
) -> Result<Vec<EndpointIndexEntry>, ImportError> {
    let mut file = zip
        .by_name("endpoints/index.json")
        .map_err(|_| ImportError::InvalidArchive("Missing endpoints/index.json".to_string()))?;
    let mut contents = String::new();
    file.read_to_string(&mut contents)?;
    Ok(serde_json::from_str(&contents)?)
}

#[derive(serde::Deserialize)]
struct EndpointImportData {
    #[allow(dead_code)]
    id: String,
    #[serde(rename = "type")]
    endpoint_type: crate::models::EndpointType,
    name: String,
    path: String,
    method: crate::models::HttpMethod,
    #[allow(dead_code)]
    enabled: bool,
    config: crate::models::EndpointConfig,
    operation_id: Option<String>,
}

fn read_endpoint<R: Read + std::io::Seek>(
    zip: &mut ZipArchive<R>,
    id: &str,
) -> Result<EndpointImportData, ImportError> {
    // Validate endpoint ID is a valid UUID to prevent path traversal attacks
    crate::db::validate_uuid(id)
        .map_err(|e| ImportError::InvalidArchive(format!("Invalid endpoint ID: {}", e)))?;

    let path = format!("endpoints/{}.json", id);
    let mut file = zip
        .by_name(&path)
        .map_err(|_| ImportError::InvalidArchive(format!("Missing {}", path)))?;
    let mut contents = String::new();
    file.read_to_string(&mut contents)?;
    Ok(serde_json::from_str(&contents)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{initialize_in_memory, initialize_local_in_memory};
    use crate::export::{export_project, ProjectExportOptions};

    fn setup_test_db() -> (Database, LocalDatabase) {
        let conn = initialize_in_memory().expect("Failed to create test db");
        let db = Database::new(conn);

        let local_conn = initialize_local_in_memory().expect("Failed to create local db");
        let local_db = LocalDatabase::new(local_conn);

        (db, local_db)
    }

    #[test]
    fn test_preview_valid_archive() {
        let (db, local_db) = setup_test_db();

        // Create and export a project
        let project = db
            .create_project("Preview Test".to_string(), 3001, "/tmp/test".to_string())
            .unwrap();

        let (archive, _) =
            export_project(&db, &local_db, &project.id, ProjectExportOptions::default()).unwrap();

        // Preview on fresh db
        let (db2, _) = setup_test_db();
        let preview = preview_project_archive(&db2, &archive).unwrap();

        assert_eq!(preview.manifest.project_name, "Preview Test");
        assert!(!preview.name_conflict);
        assert!(preview.existing_project_id.is_none());
    }

    #[test]
    fn test_preview_detects_name_conflict() {
        let (db, local_db) = setup_test_db();

        // Create project
        let project = db
            .create_project("Conflict Test".to_string(), 3001, "/tmp/test".to_string())
            .unwrap();

        let (archive, _) =
            export_project(&db, &local_db, &project.id, ProjectExportOptions::default()).unwrap();

        // Preview on same db (has the project)
        let preview = preview_project_archive(&db, &archive).unwrap();

        assert!(preview.name_conflict);
        assert_eq!(preview.existing_project_id, Some(project.id));
    }

    #[test]
    fn test_import_creates_new_project() {
        let (db, local_db) = setup_test_db();

        // Create and export
        let project = db
            .create_project("Import Test".to_string(), 3001, "/tmp/test".to_string())
            .unwrap();

        let (archive, _) =
            export_project(&db, &local_db, &project.id, ProjectExportOptions::default()).unwrap();

        // Import to fresh db
        let (db2, local_db2) = setup_test_db();
        let result = import_project(
            &db2,
            &local_db2,
            &archive,
            ProjectImportOptions {
                conflict_resolution: ConflictResolution::CreateNew,
            },
        )
        .unwrap();

        assert_eq!(result.project_name, "Import Test");

        // Verify project exists
        let imported = db2.get_project(&result.project_id).unwrap();
        assert_eq!(imported.name, "Import Test");
    }

    #[test]
    fn test_import_with_name_conflict_creates_numbered() {
        let (db, local_db) = setup_test_db();

        // Create original
        let project = db
            .create_project("My API".to_string(), 3001, "/tmp/test".to_string())
            .unwrap();

        let (archive, _) =
            export_project(&db, &local_db, &project.id, ProjectExportOptions::default()).unwrap();

        // Import to same db
        let result = import_project(
            &db,
            &local_db,
            &archive,
            ProjectImportOptions {
                conflict_resolution: ConflictResolution::CreateNew,
            },
        )
        .unwrap();

        assert_eq!(result.project_name, "My API (2)");
    }

    #[test]
    fn test_import_replace_existing() {
        let (db, local_db) = setup_test_db();

        // Create original
        let project = db
            .create_project("Replace Me".to_string(), 3001, "/tmp/test".to_string())
            .unwrap();
        let original_id = project.id.clone();

        let (archive, _) =
            export_project(&db, &local_db, &project.id, ProjectExportOptions::default()).unwrap();

        // Import with replace
        let result = import_project(
            &db,
            &local_db,
            &archive,
            ProjectImportOptions {
                conflict_resolution: ConflictResolution::ReplaceExisting {
                    project_id: original_id.clone(),
                },
            },
        )
        .unwrap();

        assert_eq!(result.project_name, "Replace Me");
        assert_ne!(result.project_id, original_id); // New ID

        // Original should be gone
        assert!(db.get_project(&original_id).is_err());
    }

    #[test]
    fn test_round_trip_with_endpoints() {
        let (db, local_db) = setup_test_db();

        // Create project with endpoint
        let project = db
            .create_project("Round Trip".to_string(), 3001, "/tmp/test".to_string())
            .unwrap();

        use crate::models::{
            EndpointConfig, EndpointType, HttpMethod, NewEndpoint, ResponseConfig, ResponseType,
        };
        use std::collections::HashMap;

        db.create_endpoint(NewEndpoint {
            project_id: project.id.clone(),
            endpoint_type: EndpointType::Mock,
            name: "Get Items".to_string(),
            path: "/items".to_string(),
            method: HttpMethod::GET,
            config: EndpointConfig::Mock {
                response: ResponseConfig {
                    response_type: ResponseType::Static,
                    status_code: 200,
                    headers: HashMap::new(),
                    body: "[]".to_string(),
                    delay: None,
                    variations: None,
                    strict_templates: true,
                    callbacks: None,
                },
            },
            operation_id: Some("getItems".to_string()),
        })
        .unwrap();

        // Export
        let (archive, export_result) =
            export_project(&db, &local_db, &project.id, ProjectExportOptions::default()).unwrap();
        assert_eq!(export_result.endpoint_count, 1);

        // Import to fresh db
        let (db2, local_db2) = setup_test_db();
        let import_result = import_project(
            &db2,
            &local_db2,
            &archive,
            ProjectImportOptions {
                conflict_resolution: ConflictResolution::CreateNew,
            },
        )
        .unwrap();

        assert_eq!(import_result.endpoint_count, 1);

        // Verify endpoint
        let endpoints = db2.get_endpoints(&import_result.project_id).unwrap();
        assert_eq!(endpoints.len(), 1);
        assert_eq!(endpoints[0].path, "/items");
        assert_eq!(endpoints[0].operation_id, Some("getItems".to_string()));
    }
}
