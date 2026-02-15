mod endpoints;
mod environments;
mod error_reports;
mod flow_runs;
mod flows;
mod local;
mod projects;
mod requests;
mod schema;
mod settings;

pub use error_reports::ErrorReportMetadata;

use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use thiserror::Error;
use uuid::Uuid;

/// Minimum valid port number (non-privileged ports start at 1024)
pub const PORT_MIN: u16 = 1024;

/// Maximum valid port number
pub const PORT_MAX: u16 = 65535;

/// Default port for mock servers
pub const DEFAULT_PORT: u16 = 3001;

/// Default port for MCP server
pub const DEFAULT_MCP_PORT: u16 = 3100;

#[derive(Error, Debug)]
pub enum DbError {
    #[error("Database error: {0}")]
    Sqlite(#[from] rusqlite::Error),

    #[error("Serialization error: {0}")]
    Json(#[from] serde_json::Error),

    #[error("Project not found: {0}")]
    ProjectNotFound(String),

    #[error("Endpoint not found: {0}")]
    EndpointNotFound(String),

    #[error("Request not found: {0}")]
    RequestNotFound(String),

    #[error("Environment not found: {0}")]
    EnvironmentNotFound(String),

    #[error("Flow not found: {0}")]
    FlowNotFound(String),

    #[error("Invalid input: {0}")]
    InvalidInput(String),

    #[error("Invalid ID format: {0}")]
    InvalidId(String),
}

/// Validates that an ID string is a valid UUID format.
/// Returns Ok(()) if valid, or Err(DbError::InvalidId) if not.
pub fn validate_uuid(id: impl AsRef<str>) -> Result<(), DbError> {
    let id_str = id.as_ref();
    Uuid::parse_str(id_str)
        .map_err(|_| DbError::InvalidId(format!("'{}' is not a valid UUID", id_str)))?;
    Ok(())
}

/// Validates that a port number is within the allowed non-privileged range.
///
/// Requirements:
/// - Port must be >= 1024 (non-privileged ports only)
/// - Port must be <= 65535 (maximum valid port)
///
/// Returns Ok(()) if valid, or Err(DbError::InvalidInput) if not.
///
/// # Example
/// ```
/// use apidevstudio_core::db::validate_port;
///
/// assert!(validate_port(3001).is_ok());  // Valid
/// assert!(validate_port(80).is_err());   // Privileged port
/// assert!(validate_port(0).is_err());    // Below minimum
/// ```
pub fn validate_port(port: u16) -> Result<(), DbError> {
    if port < PORT_MIN {
        return Err(DbError::InvalidInput(format!(
            "Port {} is in the privileged range (0-1023). Please use a port between {} and {}.",
            port, PORT_MIN, PORT_MAX
        )));
    }
    // Note: u16 max is 65535, so we don't need an upper bound check,
    // but we include it for clarity and future-proofing
    if port > PORT_MAX {
        return Err(DbError::InvalidInput(format!(
            "Port {} exceeds maximum allowed port {}.",
            port, PORT_MAX
        )));
    }
    Ok(())
}

/// Suggests an available port if the requested port is invalid or unavailable.
///
/// Returns the port to suggest based on the invalid port and reason.
pub fn suggest_port(invalid_port: u16) -> u16 {
    if invalid_port < PORT_MIN {
        DEFAULT_PORT
    } else {
        invalid_port.saturating_add(1).max(PORT_MIN)
    }
}

/// Validates that an endpoint path is a valid URL path.
///
/// Requirements:
/// - Must start with `/`
/// - Only URL-valid characters: alphanumeric, `-`, `_`, `.`, `~`, `/`, `{`, `}` (for params)
/// - No wildcards (`*`)
/// - No null bytes
///
/// Path parameters like `{id}` or `{userId}` are allowed (OpenAPI format).
///
/// Returns Ok(()) if valid, or Err(DbError::InvalidInput) if not.
pub fn validate_endpoint_path(path: impl AsRef<str>) -> Result<(), DbError> {
    let path_str = path.as_ref();

    // Check for null bytes
    if path_str.contains('\0') {
        return Err(DbError::InvalidInput(
            "Path cannot contain null bytes".to_string(),
        ));
    }

    // Must start with /
    if !path_str.starts_with('/') {
        return Err(DbError::InvalidInput(
            "Path must start with '/'".to_string(),
        ));
    }

    // No wildcards
    if path_str.contains('*') {
        return Err(DbError::InvalidInput(
            "Path cannot contain wildcards (*)".to_string(),
        ));
    }

    // Check each character is URL-valid
    // Allowed: alphanumeric, -, _, ., ~, /, {, } (for path params like {id})
    for ch in path_str.chars() {
        if !ch.is_ascii_alphanumeric()
            && ch != '-'
            && ch != '_'
            && ch != '.'
            && ch != '~'
            && ch != '/'
            && ch != '{'
            && ch != '}'
        {
            return Err(DbError::InvalidInput(format!(
                "Path contains invalid character: '{}'",
                ch
            )));
        }
    }

    Ok(())
}

impl From<DbError> for String {
    fn from(err: DbError) -> String {
        err.to_string()
    }
}

/// Thread-safe database wrapper
///
/// Uses Arc<Mutex<Connection>> internally, so cloning is cheap and shares the same connection.
#[derive(Clone)]
pub struct Database {
    pub(crate) conn: Arc<Mutex<Connection>>,
}

impl Database {
    pub fn new(conn: Connection) -> Self {
        Self {
            conn: Arc::new(Mutex::new(conn)),
        }
    }

    /// Check database integrity using SQLite's PRAGMA integrity_check
    pub fn check_integrity(&self) -> Result<bool, DbError> {
        let conn = self.conn.lock().unwrap_or_else(|e| e.into_inner());
        let result: String = conn.query_row("PRAGMA integrity_check", [], |row| row.get(0))?;
        Ok(result == "ok")
    }
}

pub fn get_db_path() -> Result<PathBuf, DbError> {
    let mut path = dirs::data_dir().unwrap_or_else(|| PathBuf::from("."));
    path.push("api-dev-studio");
    std::fs::create_dir_all(&path).map_err(|e| {
        DbError::InvalidInput(format!("Failed to create app data directory: {}", e))
    })?;
    path.push("project.db");
    Ok(path)
}

pub fn initialize() -> Result<Connection, DbError> {
    let db_path = get_db_path()?;
    let conn = Connection::open(db_path)?;

    // SQLite performance optimizations (2026-01-29)
    conn.execute_batch(
        r#"
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        PRAGMA cache_size = -64000;
        PRAGMA temp_store = MEMORY;
    "#,
    )?;

    schema::init_schema(&conn)?;
    Ok(conn)
}

/// Creates an in-memory database for testing.
/// This is available when the `test-utils` feature is enabled or during testing.
#[cfg(any(test, feature = "test-utils"))]
pub fn initialize_in_memory() -> Result<Connection, DbError> {
    let conn = Connection::open_in_memory()?;
    schema::init_schema(&conn)?;
    Ok(conn)
}

// Re-export local database types and functions
#[cfg(any(test, feature = "test-utils"))]
pub use local::initialize_local_in_memory;
pub use local::{get_local_db_path, initialize_local, LocalDatabase};

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::UpdateProjectData;

    /// Helper function to create a test database
    fn create_test_db() -> Database {
        let conn = initialize_in_memory().expect("Failed to create in-memory database");
        Database::new(conn)
    }

    mod project_tests {
        use super::*;

        #[test]
        fn test_create_project() {
            let db = create_test_db();

            let project = db
                .create_project("Test Project".to_string(), 3001, "".to_string())
                .expect("Failed to create project");

            assert_eq!(project.name, "Test Project");
            assert_eq!(project.port, 3001);
            assert!(!project.is_running);
            assert!(!project.id.is_empty());
        }

        #[test]
        fn test_get_project() {
            let db = create_test_db();

            let created = db
                .create_project("My API".to_string(), 4000, "".to_string())
                .expect("Failed to create project");

            let fetched = db.get_project(&created.id).expect("Failed to get project");

            assert_eq!(fetched.id, created.id);
            assert_eq!(fetched.name, "My API");
            assert_eq!(fetched.port, 4000);
        }

        #[test]
        fn test_get_project_not_found() {
            let db = create_test_db();

            let result = db.get_project("non-existent-id");

            assert!(result.is_err());
            assert!(matches!(result.unwrap_err(), DbError::ProjectNotFound(_)));
        }

        #[test]
        fn test_get_all_projects() {
            let db = create_test_db();

            // Create multiple projects
            db.create_project("Project A".to_string(), 3001, "".to_string())
                .unwrap();
            db.create_project("Project B".to_string(), 3002, "".to_string())
                .unwrap();
            db.create_project("Project C".to_string(), 3003, "".to_string())
                .unwrap();

            let projects = db.get_all_projects().expect("Failed to get projects");

            assert_eq!(projects.len(), 3);
        }

        #[test]
        fn test_get_all_projects_empty() {
            let db = create_test_db();

            let projects = db.get_all_projects().expect("Failed to get projects");

            assert!(projects.is_empty());
        }

        #[test]
        fn test_update_project_name() {
            let db = create_test_db();

            let created = db
                .create_project("Original Name".to_string(), 3001, "".to_string())
                .unwrap();

            let updated = db
                .update_project(
                    &created.id,
                    UpdateProjectData {
                        name: Some("New Name".to_string()),
                        ..Default::default()
                    },
                )
                .expect("Failed to update project");

            assert_eq!(updated.name, "New Name");
            assert_eq!(updated.port, 3001); // Port unchanged
        }

        #[test]
        fn test_update_project_port() {
            let db = create_test_db();

            let created = db
                .create_project("My Project".to_string(), 3001, "".to_string())
                .unwrap();

            let updated = db
                .update_project(
                    &created.id,
                    UpdateProjectData {
                        port: Some(5000),
                        ..Default::default()
                    },
                )
                .expect("Failed to update project");

            assert_eq!(updated.port, 5000);
            assert_eq!(updated.name, "My Project"); // Name unchanged
        }

        #[test]
        fn test_update_project_not_found() {
            let db = create_test_db();

            let result = db.update_project(
                "fake-id",
                UpdateProjectData {
                    name: Some("New Name".to_string()),
                    ..Default::default()
                },
            );

            assert!(result.is_err());
            assert!(matches!(result.unwrap_err(), DbError::ProjectNotFound(_)));
        }

        #[test]
        fn test_delete_project() {
            let db = create_test_db();

            let created = db
                .create_project("To Delete".to_string(), 3001, "".to_string())
                .unwrap();

            db.delete_project(&created.id)
                .expect("Failed to delete project");

            let result = db.get_project(&created.id);
            assert!(result.is_err());
        }

        #[test]
        fn test_delete_project_not_found() {
            let db = create_test_db();

            let result = db.delete_project("non-existent");

            assert!(result.is_err());
            assert!(matches!(result.unwrap_err(), DbError::ProjectNotFound(_)));
        }

        #[test]
        fn test_update_running_status() {
            let db = create_test_db();

            let created = db
                .create_project("My Server".to_string(), 3001, "".to_string())
                .unwrap();
            assert!(!created.is_running);

            db.update_project_running_status(&created.id, true)
                .expect("Failed to update running status");

            let fetched = db.get_project(&created.id).unwrap();
            assert!(fetched.is_running);

            db.update_project_running_status(&created.id, false)
                .expect("Failed to update running status");

            let fetched = db.get_project(&created.id).unwrap();
            assert!(!fetched.is_running);
        }

        #[test]
        fn test_reset_all_running_status() {
            let db = create_test_db();

            let p1 = db
                .create_project("Project 1".to_string(), 3001, "".to_string())
                .unwrap();
            let p2 = db
                .create_project("Project 2".to_string(), 3002, "".to_string())
                .unwrap();

            db.update_project_running_status(&p1.id, true).unwrap();
            db.update_project_running_status(&p2.id, true).unwrap();

            db.reset_all_running_status().expect("Failed to reset");

            let projects = db.get_all_projects().unwrap();
            for p in projects {
                assert!(!p.is_running);
            }
        }

        #[test]
        fn test_update_project_port_direct() {
            let db = create_test_db();

            let created = db
                .create_project("My API".to_string(), 3001, "".to_string())
                .unwrap();

            db.update_project_port(&created.id, 8080)
                .expect("Failed to update port");

            let fetched = db.get_project(&created.id).unwrap();
            assert_eq!(fetched.port, 8080);
        }
    }

    mod endpoint_tests {
        use super::*;
        use crate::models::{
            EndpointConfig, EndpointType, HttpMethod, NewEndpoint, ResponseConfig, ResponseType,
            UpdateEndpointData,
        };
        use std::collections::HashMap;

        fn create_mock_endpoint(project_id: &str) -> NewEndpoint {
            NewEndpoint {
                project_id: project_id.to_string(),
                endpoint_type: EndpointType::Mock,
                name: "Test Endpoint".to_string(),
                path: "/api/test".to_string(),
                method: HttpMethod::GET,
                config: EndpointConfig::Mock {
                    response: ResponseConfig {
                        response_type: ResponseType::Static,
                        status_code: 200,
                        headers: HashMap::new(),
                        body: r#"{"message": "test"}"#.to_string(),
                        delay: None,
                        variations: None,
                        strict_templates: true,
                        callbacks: None,
                    },
                },
                operation_id: None,
            }
        }

        #[test]
        fn test_create_endpoint() {
            let db = create_test_db();
            let project = db
                .create_project("Test Project".to_string(), 3001, "".to_string())
                .unwrap();

            let new_endpoint = create_mock_endpoint(&project.id);
            let endpoint = db
                .create_endpoint(new_endpoint)
                .expect("Failed to create endpoint");

            assert_eq!(endpoint.name, "Test Endpoint");
            assert_eq!(endpoint.path, "/api/test");
            assert!(matches!(endpoint.method, HttpMethod::GET));
            assert!(endpoint.enabled);
        }

        #[test]
        fn test_get_endpoint() {
            let db = create_test_db();
            let project = db
                .create_project("Test Project".to_string(), 3001, "".to_string())
                .unwrap();

            let new_endpoint = create_mock_endpoint(&project.id);
            let created = db.create_endpoint(new_endpoint).unwrap();

            let fetched = db
                .get_endpoint(&created.id)
                .expect("Failed to get endpoint");

            assert_eq!(fetched.id, created.id);
            assert_eq!(fetched.name, "Test Endpoint");
        }

        #[test]
        fn test_get_endpoint_not_found() {
            let db = create_test_db();

            let result = db.get_endpoint("non-existent");

            assert!(result.is_err());
            assert!(matches!(result.unwrap_err(), DbError::EndpointNotFound(_)));
        }

        #[test]
        fn test_get_endpoints_for_project() {
            let db = create_test_db();
            let project = db
                .create_project("Test Project".to_string(), 3001, "".to_string())
                .unwrap();

            // Create multiple endpoints
            for i in 0..3 {
                let mut new_endpoint = create_mock_endpoint(&project.id);
                new_endpoint.name = format!("Endpoint {}", i);
                new_endpoint.path = format!("/api/test/{}", i);
                db.create_endpoint(new_endpoint).unwrap();
            }

            let endpoints = db
                .get_endpoints(&project.id)
                .expect("Failed to get endpoints");

            assert_eq!(endpoints.len(), 3);
        }

        #[test]
        fn test_get_endpoints_empty() {
            let db = create_test_db();
            let project = db
                .create_project("Empty Project".to_string(), 3001, "".to_string())
                .unwrap();

            let endpoints = db
                .get_endpoints(&project.id)
                .expect("Failed to get endpoints");

            assert!(endpoints.is_empty());
        }

        #[test]
        fn test_update_endpoint_name() {
            let db = create_test_db();
            let project = db
                .create_project("Test Project".to_string(), 3001, "".to_string())
                .unwrap();
            let endpoint = db
                .create_endpoint(create_mock_endpoint(&project.id))
                .unwrap();

            let updated = db
                .update_endpoint(
                    &endpoint.id,
                    UpdateEndpointData {
                        name: Some("Updated Name".to_string()),
                        ..Default::default()
                    },
                )
                .expect("Failed to update endpoint");

            assert_eq!(updated.name, "Updated Name");
        }

        #[test]
        fn test_update_endpoint_enabled() {
            let db = create_test_db();
            let project = db
                .create_project("Test Project".to_string(), 3001, "".to_string())
                .unwrap();
            let endpoint = db
                .create_endpoint(create_mock_endpoint(&project.id))
                .unwrap();

            assert!(endpoint.enabled);

            let updated = db
                .update_endpoint(
                    &endpoint.id,
                    UpdateEndpointData {
                        enabled: Some(false),
                        ..Default::default()
                    },
                )
                .expect("Failed to update endpoint");

            assert!(!updated.enabled);
        }

        #[test]
        fn test_delete_endpoint() {
            let db = create_test_db();
            let project = db
                .create_project("Test Project".to_string(), 3001, "".to_string())
                .unwrap();
            let endpoint = db
                .create_endpoint(create_mock_endpoint(&project.id))
                .unwrap();

            db.delete_endpoint(&endpoint.id)
                .expect("Failed to delete endpoint");

            let result = db.get_endpoint(&endpoint.id);
            assert!(result.is_err());
        }

        #[test]
        fn test_find_endpoint_by_method_path() {
            let db = create_test_db();
            let project = db
                .create_project("Test Project".to_string(), 3001, "".to_string())
                .unwrap();

            let new_endpoint = create_mock_endpoint(&project.id);
            let created = db.create_endpoint(new_endpoint).unwrap();

            let found = db
                .find_endpoint_by_method_path(&project.id, &HttpMethod::GET, "/api/test")
                .expect("Failed to find endpoint");

            assert!(found.is_some());
            assert_eq!(found.unwrap().id, created.id);
        }

        #[test]
        fn test_find_endpoint_by_method_path_not_found() {
            let db = create_test_db();
            let project = db
                .create_project("Test Project".to_string(), 3001, "".to_string())
                .unwrap();

            let found = db
                .find_endpoint_by_method_path(&project.id, &HttpMethod::GET, "/not-exists")
                .expect("Failed to search");

            assert!(found.is_none());
        }
    }

    mod settings_tests {
        use super::*;
        use crate::models::UpdateSettingsData;

        #[test]
        fn test_get_default_settings() {
            let db = create_test_db();

            let settings = db.get_settings().expect("Failed to get settings");

            assert_eq!(settings.theme, "dark");
            assert_eq!(settings.default_port, 3001);
            assert!(!settings.close_to_tray);
            assert!(!settings.minimize_on_start);
        }

        #[test]
        fn test_update_settings_theme() {
            let db = create_test_db();

            let updated = db
                .update_settings(UpdateSettingsData {
                    theme: Some("light".to_string()),
                    ..Default::default()
                })
                .expect("Failed to update settings");

            assert_eq!(updated.theme, "light");
        }

        #[test]
        fn test_update_settings_port() {
            let db = create_test_db();

            let updated = db
                .update_settings(UpdateSettingsData {
                    default_port: Some(8080),
                    ..Default::default()
                })
                .expect("Failed to update settings");

            assert_eq!(updated.default_port, 8080);
        }

        #[test]
        fn test_update_settings_multiple() {
            let db = create_test_db();

            let updated = db
                .update_settings(UpdateSettingsData {
                    theme: Some("light".to_string()),
                    default_port: Some(5000),
                    close_to_tray: Some(true),
                    minimize_on_start: Some(true),
                    ..Default::default()
                })
                .expect("Failed to update settings");

            assert_eq!(updated.theme, "light");
            assert_eq!(updated.default_port, 5000);
            assert!(updated.close_to_tray);
            assert!(updated.minimize_on_start);
        }

        #[test]
        fn test_update_settings_invalid_theme() {
            let db = create_test_db();

            let result = db.update_settings(UpdateSettingsData {
                theme: Some("invalid-theme".to_string()),
                ..Default::default()
            });

            assert!(result.is_err());
            let err = result.unwrap_err();
            assert!(matches!(err, DbError::InvalidInput(_)));
            assert!(err.to_string().contains("Invalid theme"));
        }

        #[test]
        fn test_update_settings_valid_themes() {
            let db = create_test_db();

            // Test all valid theme values
            for theme in &["dark", "light", "system"] {
                let updated = db
                    .update_settings(UpdateSettingsData {
                        theme: Some(theme.to_string()),
                        ..Default::default()
                    })
                    .expect(&format!("Failed to update theme to {}", theme));

                assert_eq!(updated.theme, *theme);
            }
        }
    }

    mod uuid_validation_tests {
        use super::*;

        #[test]
        fn test_validate_uuid_valid() {
            // Standard UUID v4 format
            assert!(validate_uuid("550e8400-e29b-41d4-a716-446655440000").is_ok());
            // UUID with different case (should be accepted)
            assert!(validate_uuid("550E8400-E29B-41D4-A716-446655440000").is_ok());
            // Another valid UUID
            assert!(validate_uuid("6ba7b810-9dad-11d1-80b4-00c04fd430c8").is_ok());
        }

        #[test]
        fn test_validate_uuid_invalid_format() {
            // Not a UUID
            assert!(validate_uuid("not-a-uuid").is_err());
            // Too short
            assert!(validate_uuid("550e8400-e29b-41d4").is_err());
            // Invalid characters
            assert!(validate_uuid("550e8400-e29b-41d4-a716-44665544zzzz").is_err());
            // Too long
            assert!(validate_uuid("550e8400-e29b-41d4-a716-446655440000-extra").is_err());
            // Note: UUID without hyphens is actually valid (e.g., "550e8400e29b41d4a716446655440000")
        }

        #[test]
        fn test_validate_uuid_empty() {
            assert!(validate_uuid("").is_err());
        }

        #[test]
        fn test_validate_uuid_error_message() {
            let result = validate_uuid("invalid");
            assert!(result.is_err());
            let err = result.unwrap_err();
            assert!(matches!(err, DbError::InvalidId(_)));
            assert!(err.to_string().contains("'invalid' is not a valid UUID"));
        }

        #[test]
        fn test_validate_uuid_sql_injection_attempt() {
            // Ensure SQL injection attempts are rejected as invalid UUIDs
            assert!(validate_uuid("'; DROP TABLE projects; --").is_err());
            assert!(validate_uuid("1; SELECT * FROM users").is_err());
        }
    }

    mod endpoint_path_validation_tests {
        use super::*;

        #[test]
        fn test_valid_paths() {
            // Simple paths
            assert!(validate_endpoint_path("/").is_ok());
            assert!(validate_endpoint_path("/api").is_ok());
            assert!(validate_endpoint_path("/api/users").is_ok());
            assert!(validate_endpoint_path("/api/v1/users").is_ok());

            // With path parameters (OpenAPI format)
            assert!(validate_endpoint_path("/api/users/{id}").is_ok());
            assert!(validate_endpoint_path("/api/users/{userId}/posts/{postId}").is_ok());

            // With special allowed characters
            assert!(validate_endpoint_path("/api/user-profiles").is_ok());
            assert!(validate_endpoint_path("/api/user_profiles").is_ok());
            assert!(validate_endpoint_path("/api/v1.0/users").is_ok());
            assert!(validate_endpoint_path("/api/~user").is_ok());
        }

        #[test]
        fn test_must_start_with_slash() {
            let result = validate_endpoint_path("api/users");
            assert!(result.is_err());
            let err = result.unwrap_err();
            assert!(matches!(err, DbError::InvalidInput(_)));
            assert!(err.to_string().contains("must start with '/'"));

            assert!(validate_endpoint_path("users").is_err());
            assert!(validate_endpoint_path("").is_err());
        }

        #[test]
        fn test_no_wildcards() {
            let result = validate_endpoint_path("/api/*");
            assert!(result.is_err());
            let err = result.unwrap_err();
            assert!(matches!(err, DbError::InvalidInput(_)));
            assert!(err.to_string().contains("wildcards"));

            assert!(validate_endpoint_path("/api/*/users").is_err());
            assert!(validate_endpoint_path("/*").is_err());
        }

        #[test]
        fn test_no_null_bytes() {
            let result = validate_endpoint_path("/api/\0users");
            assert!(result.is_err());
            let err = result.unwrap_err();
            assert!(matches!(err, DbError::InvalidInput(_)));
            assert!(err.to_string().contains("null bytes"));

            assert!(validate_endpoint_path("/api/users\0").is_err());
            assert!(validate_endpoint_path("/\0").is_err());
        }

        #[test]
        fn test_invalid_characters() {
            // Spaces not allowed
            let result = validate_endpoint_path("/api/my users");
            assert!(result.is_err());
            assert!(result
                .unwrap_err()
                .to_string()
                .contains("invalid character"));

            // Query strings not allowed (? is not valid)
            assert!(validate_endpoint_path("/api/users?id=1").is_err());

            // Hash fragments not allowed
            assert!(validate_endpoint_path("/api/users#section").is_err());

            // Various special characters
            assert!(validate_endpoint_path("/api/users@domain").is_err());
            assert!(validate_endpoint_path("/api/users<>").is_err());
            assert!(validate_endpoint_path("/api/users[]").is_err());
            assert!(validate_endpoint_path("/api/users|pipe").is_err());
            assert!(validate_endpoint_path("/api/users\\backslash").is_err());

            // Note: {} is valid for path parameters like {id}
            assert!(validate_endpoint_path("/api/users/{id}").is_ok());
        }

        #[test]
        fn test_security_injection_attempts() {
            // Script injection - angle brackets are invalid
            assert!(validate_endpoint_path("/api/<script>").is_err());

            // SQL-like patterns in path - semicolons and quotes are invalid
            assert!(validate_endpoint_path("/api/users'; DROP TABLE users; --").is_err());

            // Command injection attempts - backticks and $() are invalid
            assert!(validate_endpoint_path("/api/`whoami`").is_err());
            assert!(validate_endpoint_path("/api/$(cat /etc/passwd)").is_err());

            // Note: Path traversal like /api/../etc is actually OK since these are
            // mock endpoint paths, not filesystem paths. The .. sequence only contains
            // valid URL characters (. and /).
            assert!(validate_endpoint_path("/api/../test").is_ok());
        }
    }

    mod port_validation_tests {
        use super::*;

        #[test]
        fn test_valid_ports() {
            // Minimum non-privileged port
            assert!(validate_port(1024).is_ok());
            // Common development ports
            assert!(validate_port(3000).is_ok());
            assert!(validate_port(3001).is_ok());
            assert!(validate_port(3100).is_ok());
            assert!(validate_port(8080).is_ok());
            assert!(validate_port(8443).is_ok());
            // Maximum port
            assert!(validate_port(65535).is_ok());
        }

        #[test]
        fn test_privileged_ports_rejected() {
            // Port 0 (invalid)
            let result = validate_port(0);
            assert!(result.is_err());
            let err = result.unwrap_err();
            assert!(matches!(err, DbError::InvalidInput(_)));
            assert!(err.to_string().contains("privileged range"));

            // Common privileged ports
            assert!(validate_port(22).is_err()); // SSH
            assert!(validate_port(80).is_err()); // HTTP
            assert!(validate_port(443).is_err()); // HTTPS
            assert!(validate_port(1023).is_err()); // Just below threshold
        }

        #[test]
        fn test_boundary_ports() {
            // Just below minimum
            assert!(validate_port(1023).is_err());
            // Exactly minimum
            assert!(validate_port(1024).is_ok());
            // Exactly maximum
            assert!(validate_port(65535).is_ok());
            // Note: u16 max is 65535, so no need to test above
        }

        #[test]
        fn test_error_message_includes_suggestion() {
            let result = validate_port(80);
            assert!(result.is_err());
            let err = result.unwrap_err();
            let msg = err.to_string();
            // Should mention the valid range
            assert!(msg.contains("1024"));
            assert!(msg.contains("65535"));
        }

        #[test]
        fn test_suggest_port() {
            // Privileged port should suggest default
            assert_eq!(suggest_port(80), DEFAULT_PORT);
            assert_eq!(suggest_port(0), DEFAULT_PORT);
            assert_eq!(suggest_port(443), DEFAULT_PORT);

            // Valid port should suggest next port
            assert_eq!(suggest_port(3000), 3001);
            assert_eq!(suggest_port(8080), 8081);

            // Port 1023 (privileged) should suggest default
            assert_eq!(suggest_port(1023), DEFAULT_PORT);
        }
    }
}
