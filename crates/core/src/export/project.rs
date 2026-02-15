//! Project export functionality

use chrono::Utc;
use std::io::{Cursor, Write};
use zip::write::SimpleFileOptions;
use zip::CompressionMethod;
use zip::ZipWriter;

use super::types::{ArchiveManifest, ExportError, ProjectExportOptions, ProjectExportResult};
use crate::db::{Database, LocalDatabase};
use crate::models::{Endpoint, Project, Request, RequestFilters};

/// Export a project to a ZIP archive
pub fn export_project(
    db: &Database,
    local_db: &LocalDatabase,
    project_id: &str,
    options: ProjectExportOptions,
) -> Result<(Vec<u8>, ProjectExportResult), ExportError> {
    // Get project
    let project = db
        .get_project(project_id)
        .map_err(|e| ExportError::Database(e.to_string()))?;

    // Get endpoints
    let endpoints = db
        .get_endpoints(project_id)
        .map_err(|e| ExportError::Database(e.to_string()))?;

    // Get recordings if requested
    let recordings: Vec<Request> = if options.include_recordings {
        let mut all_recordings = Vec::new();
        for endpoint in &endpoints {
            if let Ok(recs) = local_db.get_recordings(&endpoint.id) {
                all_recordings.extend(recs);
            }
        }
        all_recordings
    } else {
        Vec::new()
    };

    // Get requests if requested
    let requests: Vec<Request> = if options.include_requests {
        local_db
            .get_requests(project_id, RequestFilters::default())
            .map_err(|e| ExportError::Database(e.to_string()))?
    } else {
        Vec::new()
    };

    // Create manifest
    let manifest = ArchiveManifest {
        version: ArchiveManifest::CURRENT_VERSION.to_string(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        exported_at: Utc::now().to_rfc3339(),
        project_name: project.name.clone(),
        includes_requests: options.include_requests,
        includes_recordings: options.include_recordings,
        endpoint_count: endpoints.len(),
        recording_count: recordings.len(),
    };

    // Create ZIP archive
    let buffer = Cursor::new(Vec::new());
    let mut zip = ZipWriter::new(buffer);
    let file_options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

    // Write manifest.json
    zip.start_file("manifest.json", file_options)?;
    zip.write_all(serde_json::to_string_pretty(&manifest)?.as_bytes())?;

    // Write project.json (without id, is_running, timestamps)
    let project_data = ProjectExportData::from(&project);
    zip.start_file("project.json", file_options)?;
    zip.write_all(serde_json::to_string_pretty(&project_data)?.as_bytes())?;

    // Write endpoints/index.json
    let endpoint_index: Vec<EndpointIndexEntry> = endpoints
        .iter()
        .map(|e| EndpointIndexEntry {
            id: e.id.clone(),
            name: e.name.clone(),
            method: format!("{:?}", e.method),
            path: e.path.clone(),
        })
        .collect();
    zip.start_file("endpoints/index.json", file_options)?;
    zip.write_all(serde_json::to_string_pretty(&endpoint_index)?.as_bytes())?;

    // Write each endpoint
    for endpoint in &endpoints {
        let endpoint_data = EndpointExportData::from(endpoint);
        let path = format!("endpoints/{}.json", endpoint.id);
        zip.start_file(&path, file_options)?;
        zip.write_all(serde_json::to_string_pretty(&endpoint_data)?.as_bytes())?;
    }

    // Write recordings if included
    if options.include_recordings && !recordings.is_empty() {
        for recording in &recordings {
            if let Some(endpoint_id) = &recording.endpoint_id {
                let path = format!("recordings/{}/{}.json", endpoint_id, recording.id);
                zip.start_file(&path, file_options)?;
                zip.write_all(serde_json::to_string_pretty(&recording)?.as_bytes())?;
            }
        }
    }

    // Write requests if included
    if options.include_requests && !requests.is_empty() {
        zip.start_file("requests/requests.json", file_options)?;
        zip.write_all(serde_json::to_string_pretty(&requests)?.as_bytes())?;
    }

    // Finish ZIP
    let buffer = zip.finish()?;
    let archive_bytes = buffer.into_inner();

    let result = ProjectExportResult {
        endpoint_count: endpoints.len(),
        recording_count: recordings.len(),
        request_count: requests.len(),
        archive_size: archive_bytes.len(),
    };

    Ok((archive_bytes, result))
}

/// Project data for export (excludes runtime fields)
#[derive(serde::Serialize, serde::Deserialize)]
struct ProjectExportData {
    name: String,
    description: Option<String>,
    port: u16,
    settings: crate::models::ProjectSettings,
}

impl From<&Project> for ProjectExportData {
    fn from(p: &Project) -> Self {
        Self {
            name: p.name.clone(),
            description: p.description.clone(),
            port: p.port,
            settings: p.settings.clone(),
        }
    }
}

/// Endpoint index entry for quick overview
#[derive(serde::Serialize, serde::Deserialize)]
struct EndpointIndexEntry {
    id: String,
    name: String,
    method: String,
    path: String,
}

/// Endpoint data for export (excludes project_id, timestamps)
#[derive(serde::Serialize, serde::Deserialize)]
struct EndpointExportData {
    id: String,
    #[serde(rename = "type")]
    endpoint_type: crate::models::EndpointType,
    name: String,
    path: String,
    method: crate::models::HttpMethod,
    enabled: bool,
    config: crate::models::EndpointConfig,
    operation_id: Option<String>,
}

impl From<&Endpoint> for EndpointExportData {
    fn from(e: &Endpoint) -> Self {
        Self {
            id: e.id.clone(),
            endpoint_type: e.endpoint_type.clone(),
            name: e.name.clone(),
            path: e.path.clone(),
            method: e.method.clone(),
            enabled: e.enabled,
            config: e.config.clone(),
            operation_id: e.operation_id.clone(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{initialize_in_memory, initialize_local_in_memory};
    use std::io::Read;
    use zip::ZipArchive;

    fn setup_test_db() -> (Database, LocalDatabase) {
        let conn = initialize_in_memory().expect("Failed to create test db");
        let db = Database::new(conn);

        let local_conn = initialize_local_in_memory().expect("Failed to create local db");
        let local_db = LocalDatabase::new(local_conn);

        (db, local_db)
    }

    #[test]
    fn test_archive_manifest_version() {
        assert_eq!(ArchiveManifest::CURRENT_VERSION, "1.0");
    }

    #[test]
    fn test_export_empty_project() {
        let (db, local_db) = setup_test_db();

        // Create a project
        let project = db
            .create_project("Test Project".to_string(), 3001, "/tmp/test".to_string())
            .expect("Failed to create project");

        // Export it
        let options = ProjectExportOptions {
            include_recordings: true,
            include_requests: false,
        };
        let (archive, result) =
            export_project(&db, &local_db, &project.id, options).expect("Failed to export");

        // Verify result
        assert_eq!(result.endpoint_count, 0);
        assert_eq!(result.recording_count, 0);
        assert!(result.archive_size > 0);

        // Verify ZIP structure
        let reader = Cursor::new(archive);
        let mut zip = ZipArchive::new(reader).expect("Failed to read ZIP");

        assert!(zip.by_name("manifest.json").is_ok());
        assert!(zip.by_name("project.json").is_ok());
        assert!(zip.by_name("endpoints/index.json").is_ok());
    }

    #[test]
    fn test_export_project_with_endpoints() {
        let (db, local_db) = setup_test_db();

        // Create project
        let project = db
            .create_project("API Project".to_string(), 3002, "/tmp/api".to_string())
            .expect("Failed to create project");

        // Create endpoint
        use crate::models::{
            EndpointConfig, EndpointType, HttpMethod, NewEndpoint, ResponseConfig, ResponseType,
        };
        use std::collections::HashMap;

        let endpoint = NewEndpoint {
            project_id: project.id.clone(),
            endpoint_type: EndpointType::Mock,
            name: "Get Users".to_string(),
            path: "/users".to_string(),
            method: HttpMethod::GET,
            config: EndpointConfig::Mock {
                response: ResponseConfig {
                    response_type: ResponseType::Static,
                    status_code: 200,
                    headers: HashMap::new(),
                    body: r#"{"users": []}"#.to_string(),
                    delay: None,
                    variations: None,
                    strict_templates: true,
                    callbacks: None,
                },
            },
            operation_id: None,
        };
        db.create_endpoint(endpoint)
            .expect("Failed to create endpoint");

        // Export
        let options = ProjectExportOptions::default();
        let (archive, result) =
            export_project(&db, &local_db, &project.id, options).expect("Failed to export");

        assert_eq!(result.endpoint_count, 1);

        // Verify ZIP has endpoint file
        let reader = Cursor::new(archive);
        let mut zip = ZipArchive::new(reader).expect("Failed to read ZIP");

        // Check index
        let mut index_file = zip.by_name("endpoints/index.json").expect("Missing index");
        let mut contents = String::new();
        index_file.read_to_string(&mut contents).unwrap();
        let index: Vec<EndpointIndexEntry> = serde_json::from_str(&contents).unwrap();
        assert_eq!(index.len(), 1);
        assert_eq!(index[0].path, "/users");
    }

    #[test]
    fn test_export_manifest_contents() {
        let (db, local_db) = setup_test_db();

        let project = db
            .create_project(
                "Manifest Test".to_string(),
                3003,
                "/tmp/manifest".to_string(),
            )
            .expect("Failed to create project");

        let options = ProjectExportOptions {
            include_recordings: false,
            include_requests: true,
        };
        let (archive, _) =
            export_project(&db, &local_db, &project.id, options).expect("Failed to export");

        // Read manifest
        let reader = Cursor::new(archive);
        let mut zip = ZipArchive::new(reader).unwrap();
        let mut manifest_file = zip.by_name("manifest.json").unwrap();
        let mut contents = String::new();
        manifest_file.read_to_string(&mut contents).unwrap();

        let manifest: ArchiveManifest = serde_json::from_str(&contents).unwrap();
        assert_eq!(manifest.version, "1.0");
        assert_eq!(manifest.project_name, "Manifest Test");
        assert!(manifest.includes_requests);
        assert!(!manifest.includes_recordings);
    }
}
