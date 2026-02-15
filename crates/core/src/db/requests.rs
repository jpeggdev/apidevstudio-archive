use super::{Database, DbError};
use crate::models::{LoggedRequest, Request, RequestFilters};
use chrono::Utc;
use rusqlite::params;
use uuid::Uuid;

/// Maximum number of recordings to keep per endpoint
const MAX_RECORDINGS_PER_ENDPOINT: i32 = 50;

/// Maximum number of requests to keep per project
const MAX_REQUESTS_PER_PROJECT: i32 = 500;

impl Database {
    pub fn log_request(&self, logged_request: LoggedRequest) -> Result<String, DbError> {
        let conn = self.conn.lock().unwrap();

        let id = Uuid::new_v4().to_string();
        let timestamp = Utc::now().to_rfc3339();

        let query_json = serde_json::to_string(&logged_request.query)?;
        let headers_json = serde_json::to_string(&logged_request.headers)?;
        let response_headers_json = serde_json::to_string(&logged_request.response_headers)?;

        conn.execute(
            "INSERT INTO requests (id, project_id, endpoint_id, method, path, query, headers, body,
             status_code, response_headers, response_body, ip, forwarded_for, duration, is_starred, tags, timestamp)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)",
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
                &logged_request.duration,
                false,
                "[]",
                &timestamp,
            ],
        )?;

        // Enforce request limit per project (FIFO cleanup)
        let project_id = logged_request.project_id.clone();
        drop(conn); // Release lock before calling cleanup
        self.cleanup_old_requests(&project_id)?;

        Ok(id)
    }

    pub fn get_request(&self, id: impl AsRef<str>) -> Result<Request, DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, endpoint_id, method, path, query, headers, body,
             status_code, response_headers, response_body, ip, forwarded_for, duration, is_starred, tags, timestamp
             FROM requests WHERE id = ?1"
        )?;

        let request = stmt
            .query_row(params![id], |row| {
                let query_json: String = row.get(5)?;
                let query = serde_json::from_str(&query_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        5,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
                })?;

                let headers_json: String = row.get(6)?;
                let headers = serde_json::from_str(&headers_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        6,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
                })?;

                let response_headers_json: String = row.get(9)?;
                let response_headers =
                    serde_json::from_str(&response_headers_json).map_err(|e| {
                        rusqlite::Error::FromSqlConversionFailure(
                            9,
                            rusqlite::types::Type::Text,
                            Box::new(e),
                        )
                    })?;

                let tags_json: String = row.get(15)?;
                let tags = serde_json::from_str(&tags_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        15,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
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
                    session_id: None,
                    duration: row.get(13)?,
                    is_starred: row.get(14)?,
                    tags,
                    timestamp: row.get(16)?,
                })
            })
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
             status_code, response_headers, response_body, ip, forwarded_for, duration, is_starred, tags, timestamp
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
            .query_map(params_refs.as_slice(), |row| {
                let query_json: String = row.get(5)?;
                let query = serde_json::from_str(&query_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        5,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
                })?;

                let headers_json: String = row.get(6)?;
                let headers = serde_json::from_str(&headers_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        6,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
                })?;

                let response_headers_json: String = row.get(9)?;
                let response_headers =
                    serde_json::from_str(&response_headers_json).map_err(|e| {
                        rusqlite::Error::FromSqlConversionFailure(
                            9,
                            rusqlite::types::Type::Text,
                            Box::new(e),
                        )
                    })?;

                let tags_json: String = row.get(15)?;
                let tags = serde_json::from_str(&tags_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        15,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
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
                    session_id: None,
                    duration: row.get(13)?,
                    is_starred: row.get(14)?,
                    tags,
                    timestamp: row.get(16)?,
                })
            })?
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
        let conn = self.conn.lock().unwrap();

        for id in ids {
            conn.execute("DELETE FROM requests WHERE id = ?1", params![id])?;
        }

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

    /// Remove oldest requests when project exceeds limit (FIFO)
    pub fn cleanup_old_requests(&self, project_id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let project_id = project_id.as_ref();

        // Delete oldest non-recording requests exceeding the limit
        // Keeps starred requests but they count toward the limit
        conn.execute(
            "DELETE FROM requests
             WHERE id IN (
                 SELECT id FROM requests
                 WHERE project_id = ?1 AND (is_recording = 0 OR is_recording IS NULL)
                 ORDER BY timestamp DESC
                 LIMIT -1 OFFSET ?2
             )",
            params![project_id, MAX_REQUESTS_PER_PROJECT],
        )?;

        Ok(())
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
             status_code, response_headers, response_body, ip, forwarded_for, duration, is_starred, tags, is_recording, timestamp)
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

        // Keep only the most recent recordings per endpoint
        conn.execute(
            "DELETE FROM requests
             WHERE id IN (
                 SELECT id FROM requests
                 WHERE endpoint_id = ?1 AND is_recording = 1
                 ORDER BY timestamp DESC
                 LIMIT -1 OFFSET ?2
             )",
            params![endpoint_id, MAX_RECORDINGS_PER_ENDPOINT],
        )?;

        Ok(())
    }

    pub fn get_recordings(&self, endpoint_id: impl AsRef<str>) -> Result<Vec<Request>, DbError> {
        let conn = self.conn.lock().unwrap();
        let endpoint_id = endpoint_id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, endpoint_id, method, path, query, headers, body,
             status_code, response_headers, response_body, ip, forwarded_for, duration, is_starred, tags, timestamp
             FROM requests
             WHERE endpoint_id = ?1 AND is_recording = 1
             ORDER BY timestamp DESC"
        )?;

        let requests = stmt
            .query_map(params![endpoint_id], |row| {
                let query_json: String = row.get(5)?;
                let query = serde_json::from_str(&query_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        5,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
                })?;

                let headers_json: String = row.get(6)?;
                let headers = serde_json::from_str(&headers_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        6,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
                })?;

                let response_headers_json: String = row.get(9)?;
                let response_headers =
                    serde_json::from_str(&response_headers_json).map_err(|e| {
                        rusqlite::Error::FromSqlConversionFailure(
                            9,
                            rusqlite::types::Type::Text,
                            Box::new(e),
                        )
                    })?;

                let tags_json: String = row.get(15)?;
                let tags = serde_json::from_str(&tags_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        15,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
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
                    session_id: None,
                    duration: row.get(13)?,
                    is_starred: row.get(14)?,
                    tags,
                    timestamp: row.get(16)?,
                })
            })?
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
}
