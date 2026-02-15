use crate::Database;
use chrono::Utc;
use rusqlite::params;
use serde_json::json;
use std::sync::Arc;
use uuid::Uuid;

#[derive(Clone)]
pub struct BreadcrumbCollector {
    db: Arc<Database>,
    buffer_size: usize,
}

impl BreadcrumbCollector {
    pub fn new(db: Arc<Database>, buffer_size: usize) -> Self {
        Self { db, buffer_size }
    }

    pub fn log_command(&self, command: &str, duration_ms: u64, success: bool, error: Option<&str>) {
        let data = json!({
            "command": command,
            "duration_ms": duration_ms,
            "success": success,
            "error_message": error,
        });

        let _ = self.insert_breadcrumb("command", "tauri_command", data);
    }

    pub fn log_db_operation(
        &self,
        table: &str,
        operation: &str,
        duration_ms: u64,
        rows: Option<usize>,
    ) {
        let data = json!({
            "table": table,
            "operation": operation,
            "duration_ms": duration_ms,
            "rows_affected": rows,
        });

        let _ = self.insert_breadcrumb("db_op", "database", data);
    }

    pub fn log_server_event(&self, project_id: &str, event: &str, details: Option<&str>) {
        let data = json!({
            "project_id": project_id,
            "event": event,
            "details": details,
        });

        let _ = self.insert_breadcrumb("server_event", "server", data);
    }

    pub fn log_endpoint_change(&self, endpoint_id: &str, action: &str) {
        let data = json!({
            "endpoint_id": endpoint_id,
            "action": action,
        });

        let _ = self.insert_breadcrumb("endpoint_change", "endpoint", data);
    }

    pub fn log_navigation(&self, screen: &str) {
        let data = json!({
            "screen": screen,
        });

        let _ = self.insert_breadcrumb("navigation", "ui", data);
    }

    fn insert_breadcrumb(
        &self,
        breadcrumb_type: &str,
        category: &str,
        data: serde_json::Value,
    ) -> Result<(), rusqlite::Error> {
        let conn = self.db.conn.lock().unwrap();
        let timestamp = Utc::now().to_rfc3339();

        conn.execute(
            "INSERT INTO breadcrumbs (id, type, category, data, timestamp) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                Uuid::new_v4().to_string(),
                breadcrumb_type,
                category,
                data.to_string(),
                timestamp,
            ],
        )?;

        // Keep only recent breadcrumbs (rolling window)
        conn.execute(
            "DELETE FROM breadcrumbs WHERE id NOT IN (
                SELECT id FROM breadcrumbs ORDER BY timestamp DESC LIMIT ?1
            )",
            params![self.buffer_size],
        )?;

        Ok(())
    }

    pub fn get_recent(
        &self,
        limit: usize,
        breadcrumb_type: Option<&str>,
    ) -> Result<Vec<BreadcrumbEntry>, rusqlite::Error> {
        let conn = self.db.conn.lock().unwrap();

        if let Some(bt) = breadcrumb_type {
            let mut stmt = conn.prepare(
                "SELECT id, type, category, data, timestamp
                 FROM breadcrumbs
                 WHERE type = ?1
                 ORDER BY timestamp DESC
                 LIMIT ?2",
            )?;

            let rows = stmt.query_map(params![bt, limit], |row| {
                Ok(BreadcrumbEntry {
                    id: row.get(0)?,
                    breadcrumb_type: row.get(1)?,
                    category: row.get(2)?,
                    data: row.get::<_, String>(3)?,
                    timestamp: row.get(4)?,
                })
            })?;

            rows.collect()
        } else {
            let mut stmt = conn.prepare(
                "SELECT id, type, category, data, timestamp
                 FROM breadcrumbs
                 ORDER BY timestamp DESC
                 LIMIT ?1",
            )?;

            let rows = stmt.query_map(params![limit], |row| {
                Ok(BreadcrumbEntry {
                    id: row.get(0)?,
                    breadcrumb_type: row.get(1)?,
                    category: row.get(2)?,
                    data: row.get::<_, String>(3)?,
                    timestamp: row.get(4)?,
                })
            })?;

            rows.collect()
        }
    }

    pub fn clear(&self) -> Result<(), rusqlite::Error> {
        let conn = self.db.conn.lock().unwrap();
        conn.execute("DELETE FROM breadcrumbs", [])?;
        Ok(())
    }
}

#[derive(Debug, Clone)]
pub struct BreadcrumbEntry {
    pub id: String,
    pub breadcrumb_type: String,
    pub category: String,
    pub data: String,
    pub timestamp: String,
}
