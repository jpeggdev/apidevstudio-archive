//! Local database for sensitive data
//!
//! This database stores data that should NOT be shared or committed to version control:
//! - Recorded requests (contain auth headers, cookies, tokens)
//! - Future: any other sensitive local-only data
//!
//! The local.db file should be added to .gitignore in every project.

use super::DbError;
use crate::models::{LoggedRequest, RecordingSession, Request, RequestFilters};
use chrono::Utc;
use rusqlite::{params, Connection};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use uuid::Uuid;

/// Schema for local database (requests only - sensitive data)
const LOCAL_INIT_SQL: &str = r#"
CREATE TABLE IF NOT EXISTS requests (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    endpoint_id TEXT,
    method TEXT NOT NULL,
    path TEXT NOT NULL,
    query TEXT,
    headers TEXT NOT NULL,
    body TEXT,
    status_code INTEGER NOT NULL,
    response_headers TEXT,
    response_body TEXT,
    ip TEXT,
    forwarded_for TEXT,
    duration INTEGER,
    is_starred INTEGER DEFAULT 0,
    is_recording INTEGER DEFAULT 0,
    tags TEXT,
    timestamp TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_requests_project_id ON requests(project_id);
CREATE INDEX IF NOT EXISTS idx_requests_endpoint_id ON requests(endpoint_id);
CREATE INDEX IF NOT EXISTS idx_requests_timestamp ON requests(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_requests_recordings ON requests(endpoint_id, is_recording, timestamp DESC);

-- Composite indexes for filtered queries (performance optimization 2026-01-29)
CREATE INDEX IF NOT EXISTS idx_requests_project_method_status ON requests(project_id, method, status_code, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_requests_project_starred ON requests(project_id, is_starred, timestamp DESC);
"#;

/// Migration to add forwarded_for column to existing databases
const MIGRATION_ADD_FORWARDED_FOR: &str = r#"
ALTER TABLE requests ADD COLUMN forwarded_for TEXT;
"#;

/// Migration to add session_id column for session-grouped recordings
const MIGRATION_ADD_SESSION_ID: &str = r#"
ALTER TABLE requests ADD COLUMN session_id TEXT;
"#;

/// Maximum number of recordings to keep per endpoint
const MAX_RECORDINGS_PER_ENDPOINT: i32 = 50;

/// Thread-safe local database wrapper for sensitive data
///
/// This database stores requests and recordings that may contain
/// sensitive information like auth headers, cookies, and tokens.
/// It should be gitignored and not shared between machines.
#[derive(Clone)]
pub struct LocalDatabase {
    conn: Arc<Mutex<Connection>>,
}

impl LocalDatabase {
    pub fn new(conn: Connection) -> Self {
        Self {
            conn: Arc::new(Mutex::new(conn)),
        }
    }

    pub fn log_request(&self, logged_request: LoggedRequest) -> Result<String, DbError> {
        let conn = self.conn.lock().unwrap();

        let id = Uuid::new_v4().to_string();
        let timestamp = Utc::now().to_rfc3339();

        let query_json = serde_json::to_string(&logged_request.query)?;
        let headers_json = serde_json::to_string(&logged_request.headers)?;
        let response_headers_json = serde_json::to_string(&logged_request.response_headers)?;

        conn.execute(
            "INSERT INTO requests (id, project_id, endpoint_id, method, path, query, headers, body,
             status_code, response_headers, response_body, ip, forwarded_for, session_id, duration, is_starred, tags, timestamp)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)",
            params![
                &id,
                &logged_request.project_id,
                &logged_request.endpoint_id,
                &logged_request.method,
                &logged_request.path,
                &query_json,
                &headers_json,
                &logged_request.body,
                &logged_request.status_code,
                &response_headers_json,
                &logged_request.response_body,
                &logged_request.ip,
                &logged_request.forwarded_for,
                &logged_request.session_id,
                &logged_request.duration,
                false,
                "[]",
                &timestamp,
            ],
        )?;

        Ok(id)
    }

    pub fn get_request(&self, id: impl AsRef<str>) -> Result<Request, DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, endpoint_id, method, path, query, headers, body,
             status_code, response_headers, response_body, ip, forwarded_for, session_id, duration, is_starred, tags, timestamp
             FROM requests WHERE id = ?1"
        )?;

        let request = stmt
            .query_row(params![id], |row| Self::row_to_request(row))
            .map_err(|e| match e {
                rusqlite::Error::QueryReturnedNoRows => DbError::RequestNotFound(id.to_string()),
                e => DbError::Sqlite(e),
            })?;

        Ok(request)
    }

    pub fn get_requests(
        &self,
        project_id: impl AsRef<str>,
        filters: RequestFilters,
    ) -> Result<Vec<Request>, DbError> {
        let conn = self.conn.lock().unwrap();
        let project_id = project_id.as_ref();

        // Build query with parameterized placeholders to prevent SQL injection
        let mut query = String::from(
            "SELECT id, project_id, endpoint_id, method, path, query, headers, body,
             status_code, response_headers, response_body, ip, forwarded_for, session_id, duration, is_starred, tags, timestamp
             FROM requests WHERE project_id = ?1"
        );

        let mut param_index = 2;
        let mut params_vec: Vec<Box<dyn rusqlite::ToSql>> = vec![Box::new(project_id.to_string())];

        if filters.starred_only {
            query.push_str(" AND is_starred = 1");
        }

        if let Some(method) = &filters.method {
            query.push_str(&format!(" AND method = ?{}", param_index));
            params_vec.push(Box::new(method.clone()));
            param_index += 1;
        }

        if let Some(status) = &filters.status_code {
            // Support exact codes (200) and ranges (2xx, 4xx, 5xx)
            if let Some(digit) = status
                .strip_suffix("xx")
                .and_then(|s| s.parse::<i32>().ok())
            {
                let min = digit * 100;
                query.push_str(&format!(
                    " AND status_code >= ?{} AND status_code <= ?{}",
                    param_index,
                    param_index + 1
                ));
                params_vec.push(Box::new(min));
                params_vec.push(Box::new(min + 99));
                param_index += 2;
            } else if let Ok(code) = status.parse::<i32>() {
                query.push_str(&format!(" AND status_code = ?{}", param_index));
                params_vec.push(Box::new(code));
                param_index += 1;
            }
        }

        query.push_str(&format!(" ORDER BY timestamp DESC LIMIT ?{}", param_index));
        params_vec.push(Box::new(filters.limit as i32));

        let mut stmt = conn.prepare(&query)?;

        let params_refs: Vec<&dyn rusqlite::ToSql> =
            params_vec.iter().map(|p| p.as_ref()).collect();

        let requests = stmt
            .query_map(params_refs.as_slice(), |row| Self::row_to_request(row))?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(requests)
    }

    pub fn star_request(&self, id: impl AsRef<str>, starred: bool) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        let rows_affected = conn.execute(
            "UPDATE requests SET is_starred = ?1 WHERE id = ?2",
            params![starred, id],
        )?;

        if rows_affected == 0 {
            return Err(DbError::RequestNotFound(id.to_string()));
        }

        Ok(())
    }

    pub fn delete_requests(&self, ids: Vec<String>) -> Result<(), DbError> {
        if ids.is_empty() {
            return Ok(());
        }

        let conn = self.conn.lock().unwrap();

        // Use IN clause for batch delete (performance optimization 2026-01-29)
        // Much faster than individual DELETEs: 100 requests in <5ms instead of 100ms+
        let placeholders: Vec<String> = (1..=ids.len()).map(|i| format!("?{}", i)).collect();
        let query = format!(
            "DELETE FROM requests WHERE id IN ({})",
            placeholders.join(", ")
        );

        // Convert Vec<String> to Vec<&dyn ToSql> for rusqlite
        let params_refs: Vec<&dyn rusqlite::ToSql> =
            ids.iter().map(|id| id as &dyn rusqlite::ToSql).collect();

        conn.execute(&query, params_refs.as_slice())?;

        Ok(())
    }

    pub fn delete_all_requests(&self, project_id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let project_id = project_id.as_ref();

        conn.execute(
            "DELETE FROM requests WHERE project_id = ?1",
            params![project_id],
        )?;

        Ok(())
    }

    /// Get the most recent requests across all projects (for diagnostics)
    pub fn get_all_requests(&self, limit: usize) -> Result<Vec<Request>, DbError> {
        let conn = self.conn.lock().unwrap();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, endpoint_id, method, path, query, headers, body,
             status_code, response_headers, response_body, ip, forwarded_for, session_id, duration, is_starred, tags, timestamp
             FROM requests
             ORDER BY timestamp DESC
             LIMIT ?1"
        )?;

        let requests = stmt
            .query_map(params![limit], |row| Self::row_to_request(row))?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(requests)
    }

    // Recording-specific methods
    pub fn log_recording(&self, logged_request: LoggedRequest) -> Result<String, DbError> {
        let conn = self.conn.lock().unwrap();

        let id = Uuid::new_v4().to_string();
        let timestamp = Utc::now().to_rfc3339();

        let query_json = serde_json::to_string(&logged_request.query)?;
        let headers_json = serde_json::to_string(&logged_request.headers)?;
        let response_headers_json = serde_json::to_string(&logged_request.response_headers)?;

        conn.execute(
            "INSERT INTO requests (id, project_id, endpoint_id, method, path, query, headers, body,
             status_code, response_headers, response_body, ip, forwarded_for, session_id, duration, is_starred, tags, is_recording, timestamp)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)",
            params![
                &id,
                &logged_request.project_id,
                &logged_request.endpoint_id,
                &logged_request.method,
                &logged_request.path,
                &query_json,
                &headers_json,
                &logged_request.body,
                &logged_request.status_code,
                &response_headers_json,
                &logged_request.response_body,
                &logged_request.ip,
                &logged_request.forwarded_for,
                &logged_request.session_id,
                &logged_request.duration,
                false,
                "[]",
                true, // is_recording = true
                &timestamp,
            ],
        )?;

        // Enforce recordings limit per endpoint
        if let Some(endpoint_id) = &logged_request.endpoint_id {
            drop(conn); // Release lock before calling cleanup
            self.cleanup_old_recordings(endpoint_id)?;
        }

        Ok(id)
    }

    pub fn cleanup_old_recordings(&self, endpoint_id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let endpoint_id = endpoint_id.as_ref();

        // Performance optimization 2026-01-29: Check count first to avoid unnecessary DELETE
        // Only delete if we have more than the max limit
        let count: i64 = conn.query_row(
            "SELECT COUNT(*) FROM requests WHERE endpoint_id = ?1 AND is_recording = 1",
            params![endpoint_id],
            |row| row.get(0),
        )?;

        if count > MAX_RECORDINGS_PER_ENDPOINT as i64 {
            let to_delete = count - MAX_RECORDINGS_PER_ENDPOINT as i64;

            // Delete oldest recordings (use ASC order to delete old ones, keep recent)
            conn.execute(
                "DELETE FROM requests WHERE id IN (
                    SELECT id FROM requests
                    WHERE endpoint_id = ?1 AND is_recording = 1
                    ORDER BY timestamp ASC
                    LIMIT ?2
                )",
                params![endpoint_id, to_delete],
            )?;
        }

        Ok(())
    }

    pub fn get_recordings(&self, endpoint_id: impl AsRef<str>) -> Result<Vec<Request>, DbError> {
        let conn = self.conn.lock().unwrap();
        let endpoint_id = endpoint_id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, endpoint_id, method, path, query, headers, body,
             status_code, response_headers, response_body, ip, forwarded_for, session_id, duration, is_starred, tags, timestamp
             FROM requests
             WHERE endpoint_id = ?1 AND is_recording = 1
             ORDER BY timestamp DESC"
        )?;

        let requests = stmt
            .query_map(params![endpoint_id], |row| Self::row_to_request(row))?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(requests)
    }

    pub fn get_recordings_count(&self, endpoint_id: impl AsRef<str>) -> Result<usize, DbError> {
        let conn = self.conn.lock().unwrap();
        let endpoint_id = endpoint_id.as_ref();

        let count: usize = conn.query_row(
            "SELECT COUNT(*) FROM requests WHERE endpoint_id = ?1 AND is_recording = 1",
            params![endpoint_id],
            |row| row.get(0),
        )?;

        Ok(count)
    }

    /// Get recording counts for multiple endpoints in a single query (performance optimization 2026-01-29)
    /// Eliminates N+1 query pattern (50 sequential queries → 1 batch query)
    pub fn get_recordings_count_batch(
        &self,
        endpoint_ids: Vec<String>,
    ) -> Result<std::collections::HashMap<String, usize>, DbError> {
        if endpoint_ids.is_empty() {
            return Ok(std::collections::HashMap::new());
        }

        let conn = self.conn.lock().unwrap();

        // Use IN clause with GROUP BY to get counts for all endpoints in one query
        let placeholders: Vec<String> = (1..=endpoint_ids.len())
            .map(|i| format!("?{}", i))
            .collect();
        let query = format!(
            "SELECT endpoint_id, COUNT(*) FROM requests
             WHERE endpoint_id IN ({}) AND is_recording = 1
             GROUP BY endpoint_id",
            placeholders.join(", ")
        );

        let params_refs: Vec<&dyn rusqlite::ToSql> = endpoint_ids
            .iter()
            .map(|id| id as &dyn rusqlite::ToSql)
            .collect();

        let mut stmt = conn.prepare(&query)?;
        let counts = stmt.query_map(params_refs.as_slice(), |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, usize>(1)?))
        })?;

        let mut result = std::collections::HashMap::new();
        for count in counts {
            let (endpoint_id, count) = count?;
            result.insert(endpoint_id, count);
        }

        // Add zeros for endpoints with no recordings
        for id in endpoint_ids {
            result.entry(id).or_insert(0);
        }

        Ok(result)
    }

    pub fn delete_recording(&self, id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        let rows_affected = conn.execute(
            "DELETE FROM requests WHERE id = ?1 AND is_recording = 1",
            params![id],
        )?;

        if rows_affected == 0 {
            return Err(DbError::RequestNotFound(id.to_string()));
        }

        Ok(())
    }

    pub fn delete_recordings(&self, endpoint_id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let endpoint_id = endpoint_id.as_ref();

        conn.execute(
            "DELETE FROM requests WHERE endpoint_id = ?1 AND is_recording = 1",
            params![endpoint_id],
        )?;

        Ok(())
    }

    pub fn get_recording_sessions(&self, project_id: impl AsRef<str>) -> Result<Vec<RecordingSession>, DbError> {
        let conn = self.conn.lock().unwrap();
        let project_id = project_id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT session_id, COUNT(*) as cnt, MIN(timestamp) as first_ts, MAX(timestamp) as last_ts,
             GROUP_CONCAT(DISTINCT endpoint_id) as endpoint_ids
             FROM requests
             WHERE project_id = ?1 AND is_recording = 1 AND session_id IS NOT NULL
             GROUP BY session_id
             ORDER BY MAX(timestamp) DESC"
        )?;

        let sessions = stmt
            .query_map(params![project_id], |row| {
                let endpoint_ids_str: String = row.get(4)?;
                let endpoint_ids: Vec<String> = endpoint_ids_str
                    .split(',')
                    .filter(|s| !s.is_empty())
                    .map(|s| s.to_string())
                    .collect();
                Ok(RecordingSession {
                    session_id: row.get(0)?,
                    request_count: row.get(1)?,
                    first_timestamp: row.get(2)?,
                    last_timestamp: row.get(3)?,
                    endpoint_ids,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(sessions)
    }

    pub fn get_session_recordings(&self, session_id: impl AsRef<str>) -> Result<Vec<Request>, DbError> {
        let conn = self.conn.lock().unwrap();
        let session_id = session_id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, endpoint_id, method, path, query, headers, body,
             status_code, response_headers, response_body, ip, forwarded_for, session_id, duration, is_starred, tags, timestamp
             FROM requests
             WHERE session_id = ?1 AND is_recording = 1
             ORDER BY timestamp ASC"
        )?;

        let requests = stmt
            .query_map(params![session_id], |row| Self::row_to_request(row))?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(requests)
    }

    /// Helper function to convert a row to a Request
    /// Column order: id(0), project_id(1), endpoint_id(2), method(3), path(4), query(5), headers(6), body(7),
    ///               status_code(8), response_headers(9), response_body(10), ip(11), forwarded_for(12),
    ///               session_id(13), duration(14), is_starred(15), tags(16), timestamp(17)
    fn row_to_request(row: &rusqlite::Row) -> Result<Request, rusqlite::Error> {
        let query_json: String = row.get(5)?;
        let query = serde_json::from_str(&query_json).map_err(|e| {
            rusqlite::Error::FromSqlConversionFailure(5, rusqlite::types::Type::Text, Box::new(e))
        })?;

        let headers_json: String = row.get(6)?;
        let headers = serde_json::from_str(&headers_json).map_err(|e| {
            rusqlite::Error::FromSqlConversionFailure(6, rusqlite::types::Type::Text, Box::new(e))
        })?;

        let response_headers_json: String = row.get(9)?;
        let response_headers = serde_json::from_str(&response_headers_json).map_err(|e| {
            rusqlite::Error::FromSqlConversionFailure(9, rusqlite::types::Type::Text, Box::new(e))
        })?;

        let tags_json: String = row.get(16)?;
        let tags = serde_json::from_str(&tags_json).map_err(|e| {
            rusqlite::Error::FromSqlConversionFailure(16, rusqlite::types::Type::Text, Box::new(e))
        })?;

        Ok(Request {
            id: row.get(0)?,
            project_id: row.get(1)?,
            endpoint_id: row.get(2)?,
            method: row.get(3)?,
            path: row.get(4)?,
            query,
            headers,
            body: row.get(7)?,
            status_code: row.get(8)?,
            response_headers,
            response_body: row.get(10)?,
            ip: row.get(11)?,
            forwarded_for: row.get(12)?,
            session_id: row.get(13)?,
            duration: row.get(14)?,
            is_starred: row.get(15)?,
            tags,
            timestamp: row.get(17)?,
        })
    }
}

/// Get the path for the local database (in app data directory, alongside the main db)
pub fn get_local_db_path() -> Result<PathBuf, DbError> {
    let mut path = dirs::data_dir().unwrap_or_else(|| PathBuf::from("."));
    path.push("api-dev-studio");
    std::fs::create_dir_all(&path).map_err(|e| {
        DbError::InvalidInput(format!("Failed to create app data directory: {}", e))
    })?;
    path.push("local.db");
    Ok(path)
}

/// Initialize the local database for sensitive data
pub fn initialize_local() -> Result<Connection, DbError> {
    let db_path = get_local_db_path()?;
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

    init_local_schema(&conn)?;
    Ok(conn)
}

/// Initialize schema for local database
pub fn init_local_schema(conn: &Connection) -> Result<(), DbError> {
    conn.execute_batch(LOCAL_INIT_SQL)?;

    // Run migrations for existing databases
    run_migrations(conn)?;

    Ok(())
}

/// Run migrations for existing databases
fn run_migrations(conn: &Connection) -> Result<(), DbError> {
    // Check if forwarded_for column exists
    let has_forwarded_for: bool = conn
        .prepare("SELECT forwarded_for FROM requests LIMIT 1")
        .is_ok();

    if !has_forwarded_for {
        // Add the forwarded_for column
        let _ = conn.execute(MIGRATION_ADD_FORWARDED_FOR, []);
    }

    // Check if session_id column exists
    let has_session_id: bool = conn
        .prepare("SELECT session_id FROM requests LIMIT 1")
        .is_ok();

    if !has_session_id {
        let _ = conn.execute(MIGRATION_ADD_SESSION_ID, []);
        let _ = conn.execute_batch(
            "CREATE INDEX IF NOT EXISTS idx_requests_session ON requests(session_id, timestamp ASC);"
        );
    }

    Ok(())
}

/// Creates an in-memory local database for testing
#[cfg(any(test, feature = "test-utils"))]
pub fn initialize_local_in_memory() -> Result<Connection, DbError> {
    let conn = Connection::open_in_memory()?;
    init_local_schema(&conn)?;
    Ok(conn)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn create_test_db() -> LocalDatabase {
        let conn = initialize_local_in_memory().expect("Failed to create in-memory database");
        LocalDatabase::new(conn)
    }

    fn create_test_request(project_id: &str) -> LoggedRequest {
        LoggedRequest {
            project_id: project_id.to_string(),
            endpoint_id: None,
            method: "GET".to_string(),
            path: "/api/test".to_string(),
            query: HashMap::new(),
            headers: HashMap::new(),
            body: None,
            status_code: 200,
            response_headers: HashMap::new(),
            response_body: Some(r#"{"ok": true}"#.to_string()),
            ip: "127.0.0.1".to_string(),
            forwarded_for: None,
            session_id: None,
            duration: 50,
        }
    }

    mod request_tests {
        use super::*;

        #[test]
        fn test_log_request() {
            let db = create_test_db();
            let request = create_test_request("project-1");

            let id = db.log_request(request).expect("Failed to log request");
            assert!(!id.is_empty());

            let fetched = db.get_request(&id).expect("Failed to get request");
            assert_eq!(fetched.project_id, "project-1");
            assert_eq!(fetched.method, "GET");
            assert_eq!(fetched.path, "/api/test");
        }

        #[test]
        fn test_get_request_not_found() {
            let db = create_test_db();

            let result = db.get_request("non-existent");

            assert!(result.is_err());
            assert!(matches!(result.unwrap_err(), DbError::RequestNotFound(_)));
        }

        #[test]
        fn test_get_requests() {
            let db = create_test_db();

            // Log multiple requests
            for _ in 0..3 {
                db.log_request(create_test_request("project-1")).unwrap();
            }

            let requests = db
                .get_requests("project-1", RequestFilters::default())
                .expect("Failed to get requests");

            assert_eq!(requests.len(), 3);
        }

        #[test]
        fn test_get_requests_empty() {
            let db = create_test_db();

            let requests = db
                .get_requests("no-project", RequestFilters::default())
                .expect("Failed to get requests");

            assert!(requests.is_empty());
        }

        #[test]
        fn test_get_requests_filter_by_method() {
            let db = create_test_db();

            let mut get_req = create_test_request("project-1");
            get_req.method = "GET".to_string();
            db.log_request(get_req).unwrap();

            let mut post_req = create_test_request("project-1");
            post_req.method = "POST".to_string();
            post_req.path = "/api/create".to_string();
            db.log_request(post_req).unwrap();

            let filters = RequestFilters {
                method: Some("POST".to_string()),
                ..Default::default()
            };
            let requests = db
                .get_requests("project-1", filters)
                .expect("Failed to get requests");

            assert_eq!(requests.len(), 1);
            assert_eq!(requests[0].method, "POST");
        }

        #[test]
        fn test_get_requests_filter_starred_only() {
            let db = create_test_db();

            let req1 = create_test_request("project-1");
            let id1 = db.log_request(req1).unwrap();

            let mut req2 = create_test_request("project-1");
            req2.path = "/api/test/2".to_string();
            db.log_request(req2).unwrap();

            // Star one request
            db.star_request(&id1, true).unwrap();

            let filters = RequestFilters {
                starred_only: true,
                ..Default::default()
            };
            let requests = db
                .get_requests("project-1", filters)
                .expect("Failed to get requests");

            assert_eq!(requests.len(), 1);
            assert_eq!(requests[0].id, id1);
        }

        #[test]
        fn test_get_requests_filter_by_status_code_exact() {
            let db = create_test_db();

            let mut req200 = create_test_request("project-1");
            req200.status_code = 200;
            db.log_request(req200).unwrap();

            let mut req404 = create_test_request("project-1");
            req404.status_code = 404;
            req404.path = "/api/notfound".to_string();
            db.log_request(req404).unwrap();

            let filters = RequestFilters {
                status_code: Some("404".to_string()),
                ..Default::default()
            };
            let requests = db
                .get_requests("project-1", filters)
                .expect("Failed to get requests");

            assert_eq!(requests.len(), 1);
            assert_eq!(requests[0].status_code, 404);
        }

        #[test]
        fn test_get_requests_filter_by_status_code_range() {
            let db = create_test_db();

            let mut req200 = create_test_request("project-1");
            req200.status_code = 200;
            db.log_request(req200).unwrap();

            let mut req201 = create_test_request("project-1");
            req201.status_code = 201;
            req201.path = "/api/created".to_string();
            db.log_request(req201).unwrap();

            let mut req500 = create_test_request("project-1");
            req500.status_code = 500;
            req500.path = "/api/error".to_string();
            db.log_request(req500).unwrap();

            // Filter by 2xx
            let filters = RequestFilters {
                status_code: Some("2xx".to_string()),
                ..Default::default()
            };
            let requests = db
                .get_requests("project-1", filters)
                .expect("Failed to get requests");

            assert_eq!(requests.len(), 2);
            for r in &requests {
                assert!(r.status_code >= 200 && r.status_code < 300);
            }
        }

        #[test]
        fn test_star_request() {
            let db = create_test_db();
            let id = db.log_request(create_test_request("project-1")).unwrap();

            // Initially not starred
            let fetched = db.get_request(&id).unwrap();
            assert!(!fetched.is_starred);

            // Star it
            db.star_request(&id, true).expect("Failed to star request");
            let fetched = db.get_request(&id).unwrap();
            assert!(fetched.is_starred);

            // Unstar it
            db.star_request(&id, false)
                .expect("Failed to unstar request");
            let fetched = db.get_request(&id).unwrap();
            assert!(!fetched.is_starred);
        }

        #[test]
        fn test_star_request_not_found() {
            let db = create_test_db();

            let result = db.star_request("non-existent", true);

            assert!(result.is_err());
            assert!(matches!(result.unwrap_err(), DbError::RequestNotFound(_)));
        }

        #[test]
        fn test_delete_requests() {
            let db = create_test_db();
            let id1 = db.log_request(create_test_request("project-1")).unwrap();

            let mut req2 = create_test_request("project-1");
            req2.path = "/api/test/2".to_string();
            let id2 = db.log_request(req2).unwrap();

            // Delete first request
            db.delete_requests(vec![id1.clone()])
                .expect("Failed to delete");

            // First should be gone
            assert!(db.get_request(&id1).is_err());

            // Second should still exist
            assert!(db.get_request(&id2).is_ok());
        }

        #[test]
        fn test_delete_all_requests() {
            let db = create_test_db();

            for _ in 0..5 {
                db.log_request(create_test_request("project-1")).unwrap();
            }

            let filters = RequestFilters::default();
            assert_eq!(
                db.get_requests("project-1", filters.clone()).unwrap().len(),
                5
            );

            db.delete_all_requests("project-1")
                .expect("Failed to delete all");

            let requests = db.get_requests("project-1", filters).unwrap();
            assert!(requests.is_empty());
        }

        #[test]
        fn test_requests_isolated_by_project() {
            let db = create_test_db();

            // Log requests for two different projects
            for _ in 0..3 {
                db.log_request(create_test_request("project-1")).unwrap();
            }

            for _ in 0..2 {
                db.log_request(create_test_request("project-2")).unwrap();
            }

            let p1_requests = db
                .get_requests("project-1", RequestFilters::default())
                .unwrap();
            let p2_requests = db
                .get_requests("project-2", RequestFilters::default())
                .unwrap();

            assert_eq!(p1_requests.len(), 3);
            assert_eq!(p2_requests.len(), 2);
        }

        #[test]
        fn test_request_with_body_and_headers() {
            let db = create_test_db();

            let mut request = create_test_request("project-1");
            request.method = "POST".to_string();
            request.body = Some(r#"{"name": "test"}"#.to_string());
            request.headers = HashMap::from([
                ("Content-Type".to_string(), "application/json".to_string()),
                ("Authorization".to_string(), "Bearer token123".to_string()),
            ]);
            request.response_headers =
                HashMap::from([("Content-Type".to_string(), "application/json".to_string())]);

            let id = db.log_request(request).unwrap();

            let fetched = db.get_request(&id).unwrap();
            assert_eq!(fetched.body, Some(r#"{"name": "test"}"#.to_string()));
            assert_eq!(
                fetched.headers.get("Content-Type"),
                Some(&"application/json".to_string())
            );
            assert_eq!(
                fetched.headers.get("Authorization"),
                Some(&"Bearer token123".to_string())
            );
        }

        #[test]
        fn test_request_with_forwarded_for() {
            let db = create_test_db();

            let mut request = create_test_request("project-1");
            request.forwarded_for = Some("192.168.1.100, 10.0.0.1".to_string());

            let id = db.log_request(request).unwrap();

            let fetched = db.get_request(&id).unwrap();
            assert_eq!(
                fetched.forwarded_for,
                Some("192.168.1.100, 10.0.0.1".to_string())
            );
        }
    }

    mod recording_tests {
        use super::*;

        fn create_test_recording(project_id: &str, endpoint_id: &str) -> LoggedRequest {
            LoggedRequest {
                project_id: project_id.to_string(),
                endpoint_id: Some(endpoint_id.to_string()),
                method: "GET".to_string(),
                path: "/api/test".to_string(),
                query: HashMap::new(),
                headers: HashMap::new(),
                body: None,
                status_code: 200,
                response_headers: HashMap::new(),
                response_body: Some(r#"{"data": "recorded"}"#.to_string()),
                ip: "127.0.0.1".to_string(),
                forwarded_for: None,
                session_id: None,
                duration: 100,
            }
        }

        #[test]
        fn test_log_recording() {
            let db = create_test_db();
            let request = create_test_recording("project-1", "endpoint-1");

            let id = db.log_recording(request).expect("Failed to log recording");

            let recordings = db.get_recordings("endpoint-1").unwrap();
            assert_eq!(recordings.len(), 1);
            assert_eq!(recordings[0].id, id);
        }

        #[test]
        fn test_get_recordings() {
            let db = create_test_db();

            for i in 0..3 {
                let mut request = create_test_recording("project-1", "endpoint-1");
                request.path = format!("/api/test/{}", i);
                db.log_recording(request).unwrap();
            }

            let recordings = db
                .get_recordings("endpoint-1")
                .expect("Failed to get recordings");

            assert_eq!(recordings.len(), 3);
        }

        #[test]
        fn test_get_recordings_empty() {
            let db = create_test_db();

            let recordings = db
                .get_recordings("no-endpoint")
                .expect("Failed to get recordings");

            assert!(recordings.is_empty());
        }

        #[test]
        fn test_get_recordings_count() {
            let db = create_test_db();

            for _ in 0..5 {
                db.log_recording(create_test_recording("project-1", "endpoint-1"))
                    .unwrap();
            }

            let count = db
                .get_recordings_count("endpoint-1")
                .expect("Failed to get count");

            assert_eq!(count, 5);
        }

        #[test]
        fn test_delete_recording() {
            let db = create_test_db();
            let request = create_test_recording("project-1", "endpoint-1");
            let id = db.log_recording(request).unwrap();

            assert_eq!(db.get_recordings_count("endpoint-1").unwrap(), 1);

            db.delete_recording(&id)
                .expect("Failed to delete recording");

            assert_eq!(db.get_recordings_count("endpoint-1").unwrap(), 0);
        }

        #[test]
        fn test_delete_recording_not_found() {
            let db = create_test_db();

            let result = db.delete_recording("non-existent");

            assert!(result.is_err());
            assert!(matches!(result.unwrap_err(), DbError::RequestNotFound(_)));
        }

        #[test]
        fn test_delete_recordings_for_endpoint() {
            let db = create_test_db();

            for _ in 0..5 {
                db.log_recording(create_test_recording("project-1", "endpoint-1"))
                    .unwrap();
            }

            assert_eq!(db.get_recordings_count("endpoint-1").unwrap(), 5);

            db.delete_recordings("endpoint-1")
                .expect("Failed to delete recordings");

            assert_eq!(db.get_recordings_count("endpoint-1").unwrap(), 0);
        }

        #[test]
        fn test_recordings_isolated_by_endpoint() {
            let db = create_test_db();

            for _ in 0..3 {
                db.log_recording(create_test_recording("project-1", "endpoint-1"))
                    .unwrap();
            }

            for _ in 0..2 {
                db.log_recording(create_test_recording("project-1", "endpoint-2"))
                    .unwrap();
            }

            assert_eq!(db.get_recordings_count("endpoint-1").unwrap(), 3);
            assert_eq!(db.get_recordings_count("endpoint-2").unwrap(), 2);

            // Delete recordings for endpoint-1 only
            db.delete_recordings("endpoint-1").unwrap();

            assert_eq!(db.get_recordings_count("endpoint-1").unwrap(), 0);
            assert_eq!(db.get_recordings_count("endpoint-2").unwrap(), 2);
        }

        #[test]
        fn test_recordings_ordered_by_timestamp_desc() {
            let db = create_test_db();

            for i in 0..3 {
                let mut request = create_test_recording("project-1", "endpoint-1");
                request.path = format!("/api/test/{}", i);
                db.log_recording(request).unwrap();
                // Small delay to ensure different timestamps
                std::thread::sleep(std::time::Duration::from_millis(10));
            }

            let recordings = db.get_recordings("endpoint-1").unwrap();

            // Most recent first (DESC order)
            assert!(recordings[0].path.contains("2"));
            assert!(recordings[1].path.contains("1"));
            assert!(recordings[2].path.contains("0"));
        }
    }
}
