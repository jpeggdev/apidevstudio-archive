use super::{Database, DbError};
use crate::models::{
    Endpoint, EndpointConfig, EndpointType, HttpMethod, NewEndpoint, UpdateEndpointData,
};
use chrono::Utc;
use regex::Regex;
use rusqlite::params;
use uuid::Uuid;

impl Database {
    pub fn create_endpoint(&self, new_endpoint: NewEndpoint) -> Result<Endpoint, DbError> {
        let conn = self.conn.lock().unwrap();

        let endpoint = Endpoint {
            id: Uuid::new_v4().to_string(),
            project_id: new_endpoint.project_id,
            endpoint_type: new_endpoint.endpoint_type,
            name: new_endpoint.name,
            path: new_endpoint.path,
            method: new_endpoint.method,
            enabled: true,
            config: new_endpoint.config,
            operation_id: new_endpoint.operation_id,
            created_at: Utc::now().to_rfc3339(),
            updated_at: Utc::now().to_rfc3339(),
        };

        let endpoint_type_str = match &endpoint.endpoint_type {
            EndpointType::Mock => "mock",
            EndpointType::Webhook => "webhook",
            EndpointType::Proxy => "proxy",
        };

        let method_str = format!("{:?}", endpoint.method);
        let config_json = serde_json::to_string(&endpoint.config)?;

        conn.execute(
            "INSERT INTO endpoints (id, project_id, type, name, path, method, enabled, config, operation_id, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            params![
                &endpoint.id,
                &endpoint.project_id,
                endpoint_type_str,
                &endpoint.name,
                &endpoint.path,
                method_str,
                &endpoint.enabled,
                &config_json,
                &endpoint.operation_id,
                &endpoint.created_at,
                &endpoint.updated_at,
            ],
        )?;

        Ok(endpoint)
    }

    /// Restore an endpoint with its original ID and timestamps (for undo/redo)
    pub fn restore_endpoint(&self, endpoint: Endpoint) -> Result<Endpoint, DbError> {
        let conn = self.conn.lock().unwrap();

        let endpoint_type_str = match &endpoint.endpoint_type {
            EndpointType::Mock => "mock",
            EndpointType::Webhook => "webhook",
            EndpointType::Proxy => "proxy",
        };

        let method_str = format!("{:?}", endpoint.method);
        let config_json = serde_json::to_string(&endpoint.config)?;

        conn.execute(
            "INSERT INTO endpoints (id, project_id, type, name, path, method, enabled, config, operation_id, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            params![
                &endpoint.id,
                &endpoint.project_id,
                endpoint_type_str,
                &endpoint.name,
                &endpoint.path,
                method_str,
                &endpoint.enabled,
                &config_json,
                &endpoint.operation_id,
                &endpoint.created_at,
                &endpoint.updated_at,
            ],
        )?;

        Ok(endpoint)
    }

    pub fn get_endpoint(&self, id: impl AsRef<str>) -> Result<Endpoint, DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, type, name, path, method, enabled, config, operation_id, created_at, updated_at
             FROM endpoints WHERE id = ?1"
        )?;

        let endpoint = stmt
            .query_row(params![id], |row| {
                let endpoint_type_str: String = row.get(2)?;
                let endpoint_type = match endpoint_type_str.as_str() {
                    "mock" => EndpointType::Mock,
                    "webhook" => EndpointType::Webhook,
                    "proxy" => EndpointType::Proxy,
                    _ => return Err(rusqlite::Error::InvalidQuery),
                };

                let method_str: String = row.get(5)?;
                let method = match method_str.as_str() {
                    "GET" => HttpMethod::GET,
                    "POST" => HttpMethod::POST,
                    "PUT" => HttpMethod::PUT,
                    "PATCH" => HttpMethod::PATCH,
                    "DELETE" => HttpMethod::DELETE,
                    "OPTIONS" => HttpMethod::OPTIONS,
                    "HEAD" => HttpMethod::HEAD,
                    _ => return Err(rusqlite::Error::InvalidQuery),
                };

                let config_json: String = row.get(7)?;
                let config: EndpointConfig = serde_json::from_str(&config_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        7,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
                })?;

                Ok(Endpoint {
                    id: row.get(0)?,
                    project_id: row.get(1)?,
                    endpoint_type,
                    name: row.get(3)?,
                    path: row.get(4)?,
                    method,
                    enabled: row.get(6)?,
                    config,
                    operation_id: row.get(8)?,
                    created_at: row.get(9)?,
                    updated_at: row.get(10)?,
                })
            })
            .map_err(|e| match e {
                rusqlite::Error::QueryReturnedNoRows => DbError::EndpointNotFound(id.to_string()),
                e => DbError::Sqlite(e),
            })?;

        Ok(endpoint)
    }

    pub fn get_endpoints(&self, project_id: impl AsRef<str>) -> Result<Vec<Endpoint>, DbError> {
        let conn = self.conn.lock().unwrap();
        let project_id = project_id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, type, name, path, method, enabled, config, operation_id, created_at, updated_at
             FROM endpoints WHERE project_id = ?1 ORDER BY created_at ASC"
        )?;

        let endpoints = stmt
            .query_map(params![project_id], |row| {
                let endpoint_type_str: String = row.get(2)?;
                let endpoint_type = match endpoint_type_str.as_str() {
                    "mock" => EndpointType::Mock,
                    "webhook" => EndpointType::Webhook,
                    "proxy" => EndpointType::Proxy,
                    _ => return Err(rusqlite::Error::InvalidQuery),
                };

                let method_str: String = row.get(5)?;
                let method = match method_str.as_str() {
                    "GET" => HttpMethod::GET,
                    "POST" => HttpMethod::POST,
                    "PUT" => HttpMethod::PUT,
                    "PATCH" => HttpMethod::PATCH,
                    "DELETE" => HttpMethod::DELETE,
                    "OPTIONS" => HttpMethod::OPTIONS,
                    "HEAD" => HttpMethod::HEAD,
                    _ => return Err(rusqlite::Error::InvalidQuery),
                };

                let config_json: String = row.get(7)?;
                let config: EndpointConfig = serde_json::from_str(&config_json).map_err(|e| {
                    rusqlite::Error::FromSqlConversionFailure(
                        7,
                        rusqlite::types::Type::Text,
                        Box::new(e),
                    )
                })?;

                Ok(Endpoint {
                    id: row.get(0)?,
                    project_id: row.get(1)?,
                    endpoint_type,
                    name: row.get(3)?,
                    path: row.get(4)?,
                    method,
                    enabled: row.get(6)?,
                    config,
                    operation_id: row.get(8)?,
                    created_at: row.get(9)?,
                    updated_at: row.get(10)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(endpoints)
    }

    pub fn update_endpoint(
        &self,
        id: impl AsRef<str>,
        data: UpdateEndpointData,
    ) -> Result<Endpoint, DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        // First check if endpoint exists
        drop(conn);
        let _ = self.get_endpoint(id)?;
        let conn = self.conn.lock().unwrap();

        let updated_at = Utc::now().to_rfc3339();

        // Performance optimization 2026-01-29: Build single UPDATE with only changed fields
        // Instead of 5 separate UPDATEs, use one dynamic UPDATE statement
        let mut updates = Vec::new();
        let mut params: Vec<Box<dyn rusqlite::ToSql>> = Vec::new();

        if let Some(name) = &data.name {
            updates.push("name = ?");
            params.push(Box::new(name.clone()));
        }
        if let Some(path) = &data.path {
            updates.push("path = ?");
            params.push(Box::new(path.clone()));
        }
        if let Some(method) = &data.method {
            updates.push("method = ?");
            params.push(Box::new(format!("{:?}", method)));
        }
        if let Some(enabled) = data.enabled {
            updates.push("enabled = ?");
            params.push(Box::new(enabled));
        }
        if let Some(config) = &data.config {
            updates.push("config = ?");
            let config_json = serde_json::to_string(config)?;
            params.push(Box::new(config_json));
        }

        // Only execute UPDATE if there are fields to update
        if !updates.is_empty() {
            updates.push("updated_at = ?");
            params.push(Box::new(updated_at));

            // Build dynamic query with numbered placeholders
            let set_clause = updates
                .iter()
                .enumerate()
                .map(|(i, field)| format!("{} {}", field.replace("?", &format!("?{}", i + 1)), ""))
                .collect::<Vec<_>>()
                .join(", ");

            let query = format!(
                "UPDATE endpoints SET {} WHERE id = ?{}",
                set_clause,
                params.len() + 1
            );
            params.push(Box::new(id.to_string()));

            let params_refs: Vec<&dyn rusqlite::ToSql> =
                params.iter().map(|p| p.as_ref()).collect();

            conn.execute(&query, params_refs.as_slice())?;
        }

        drop(conn);
        self.get_endpoint(id)
    }

    pub fn delete_endpoint(&self, id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        let rows_affected = conn.execute("DELETE FROM endpoints WHERE id = ?1", params![id])?;

        if rows_affected == 0 {
            return Err(DbError::EndpointNotFound(id.to_string()));
        }

        Ok(())
    }

    pub fn find_endpoint_by_method_path(
        &self,
        project_id: impl AsRef<str>,
        method: &HttpMethod,
        path: impl AsRef<str>,
    ) -> Result<Option<Endpoint>, DbError> {
        let conn = self.conn.lock().unwrap();
        let project_id = project_id.as_ref();
        let path = path.as_ref();
        let method_str = format!("{:?}", method);

        let mut stmt = conn.prepare(
            "SELECT id, project_id, type, name, path, method, enabled, config, operation_id, created_at, updated_at
             FROM endpoints WHERE project_id = ?1 AND method = ?2 AND path = ?3 LIMIT 1"
        )?;

        let result = stmt.query_row(params![project_id, method_str, path], |row| {
            let endpoint_type_str: String = row.get(2)?;
            let endpoint_type = match endpoint_type_str.as_str() {
                "mock" => EndpointType::Mock,
                "webhook" => EndpointType::Webhook,
                "proxy" => EndpointType::Proxy,
                _ => return Err(rusqlite::Error::InvalidQuery),
            };

            let method_str: String = row.get(5)?;
            let method = match method_str.as_str() {
                "GET" => HttpMethod::GET,
                "POST" => HttpMethod::POST,
                "PUT" => HttpMethod::PUT,
                "PATCH" => HttpMethod::PATCH,
                "DELETE" => HttpMethod::DELETE,
                "OPTIONS" => HttpMethod::OPTIONS,
                "HEAD" => HttpMethod::HEAD,
                _ => return Err(rusqlite::Error::InvalidQuery),
            };

            let config_json: String = row.get(7)?;
            let config: EndpointConfig = serde_json::from_str(&config_json).map_err(|e| {
                rusqlite::Error::FromSqlConversionFailure(
                    7,
                    rusqlite::types::Type::Text,
                    Box::new(e),
                )
            })?;

            Ok(Endpoint {
                id: row.get(0)?,
                project_id: row.get(1)?,
                endpoint_type,
                name: row.get(3)?,
                path: row.get(4)?,
                method,
                enabled: row.get(6)?,
                config,
                operation_id: row.get(8)?,
                created_at: row.get(9)?,
                updated_at: row.get(10)?,
            })
        });

        match result {
            Ok(endpoint) => Ok(Some(endpoint)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(DbError::Sqlite(e)),
        }
    }

    /// Delete all endpoints matching the given project_id, method, and path.
    /// Returns the number of rows deleted. Used by import to clean up duplicates
    /// before creating fresh endpoints.
    pub fn delete_endpoints_by_method_path(
        &self,
        project_id: impl AsRef<str>,
        method: &HttpMethod,
        path: impl AsRef<str>,
    ) -> Result<usize, DbError> {
        let conn = self.conn.lock().unwrap();
        let project_id = project_id.as_ref();
        let path = path.as_ref();
        let method_str = format!("{:?}", method);

        let rows = conn.execute(
            "DELETE FROM endpoints WHERE project_id = ?1 AND method = ?2 AND path = ?3",
            params![project_id, method_str, path],
        )?;

        Ok(rows)
    }

    /// Migrate endpoint paths from Express.js `:id` format to OpenAPI `{id}` format.
    ///
    /// This is a one-time migration that updates all endpoints with paths containing
    /// `:param` style parameters to use `{param}` style instead.
    ///
    /// Returns the number of endpoints that were updated.
    pub fn migrate_path_params_to_openapi_format(&self) -> Result<usize, DbError> {
        let conn = self.conn.lock().unwrap();

        // Find all endpoints with :param style paths
        let mut stmt = conn.prepare("SELECT id, path FROM endpoints WHERE path LIKE '%:%'")?;

        let endpoints: Vec<(String, String)> = stmt
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
            .filter_map(|r| r.ok())
            .collect();

        if endpoints.is_empty() {
            return Ok(0);
        }

        let param_re = Regex::new(r":(\w+)").unwrap();
        let updated_at = Utc::now().to_rfc3339();
        let mut updated_count = 0;

        for (id, path) in endpoints {
            // Convert :userId to {userId}
            let new_path = param_re.replace_all(&path, "{$1}").to_string();

            if new_path != path {
                conn.execute(
                    "UPDATE endpoints SET path = ?1, updated_at = ?2 WHERE id = ?3",
                    params![new_path, &updated_at, id],
                )?;
                updated_count += 1;
            }
        }

        Ok(updated_count)
    }
}
