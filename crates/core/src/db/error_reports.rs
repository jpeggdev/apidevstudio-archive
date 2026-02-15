use crate::db::{Database, DbError};
use rusqlite::params;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ErrorReportMetadata {
    pub id: String,
    pub report_type: String,
    pub error_message: Option<String>,
    pub created_at: String,
    pub file_path: String,
    pub submitted: bool,
    pub submitted_at: Option<String>,
}

impl Database {
    /// Insert a new error report metadata entry
    pub fn insert_error_report(
        &self,
        id: &str,
        report_type: &str,
        error_message: Option<&str>,
        file_path: &str,
        created_at: &str,
    ) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO error_reports (id, type, error_message, file_path, created_at, submitted, submitted_at)
             VALUES (?1, ?2, ?3, ?4, ?5, 0, NULL)",
            params![id, report_type, error_message, file_path, created_at],
        )?;
        Ok(())
    }

    /// Get all error reports, ordered by most recent first
    pub fn get_error_reports(&self) -> Result<Vec<ErrorReportMetadata>, DbError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, type, error_message, created_at, file_path, submitted, submitted_at
             FROM error_reports
             ORDER BY created_at DESC",
        )?;

        let reports = stmt
            .query_map([], |row| {
                Ok(ErrorReportMetadata {
                    id: row.get(0)?,
                    report_type: row.get(1)?,
                    error_message: row.get(2)?,
                    created_at: row.get(3)?,
                    file_path: row.get(4)?,
                    submitted: row.get(5)?,
                    submitted_at: row.get(6)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(reports)
    }

    /// Get a single error report by ID
    pub fn get_error_report(&self, id: &str) -> Result<ErrorReportMetadata, DbError> {
        let conn = self.conn.lock().unwrap();
        let report = conn.query_row(
            "SELECT id, type, error_message, created_at, file_path, submitted, submitted_at
             FROM error_reports
             WHERE id = ?1",
            params![id],
            |row| {
                Ok(ErrorReportMetadata {
                    id: row.get(0)?,
                    report_type: row.get(1)?,
                    error_message: row.get(2)?,
                    created_at: row.get(3)?,
                    file_path: row.get(4)?,
                    submitted: row.get(5)?,
                    submitted_at: row.get(6)?,
                })
            },
        )?;
        Ok(report)
    }

    /// Delete an error report by ID
    pub fn delete_error_report(&self, id: &str) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let rows_affected = conn.execute("DELETE FROM error_reports WHERE id = ?1", params![id])?;

        if rows_affected == 0 {
            return Err(DbError::InvalidInput(format!(
                "Error report not found: {}",
                id
            )));
        }

        Ok(())
    }

    /// Delete all error reports, returning the IDs of deleted reports
    pub fn delete_all_error_reports(&self) -> Result<Vec<String>, DbError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT id FROM error_reports")?;
        let ids: Vec<String> = stmt
            .query_map([], |row| row.get(0))?
            .collect::<Result<Vec<_>, _>>()?;
        conn.execute("DELETE FROM error_reports", [])?;
        Ok(ids)
    }

    /// Mark an error report as submitted
    pub fn mark_error_report_submitted(&self, id: &str, submitted_at: &str) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let rows_affected = conn.execute(
            "UPDATE error_reports SET submitted = 1, submitted_at = ?2 WHERE id = ?1",
            params![id, submitted_at],
        )?;

        if rows_affected == 0 {
            return Err(DbError::InvalidInput(format!(
                "Error report not found: {}",
                id
            )));
        }

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db;

    #[test]
    fn test_insert_and_get_error_report() {
        let conn = db::initialize_in_memory().unwrap();
        let db = Database::new(conn);

        let id = "test-report-1";
        let report_type = "crash";
        let error_message = Some("Test error");
        let file_path = "/path/to/report.json";
        let created_at = "2026-01-28T12:00:00Z";

        db.insert_error_report(id, report_type, error_message, file_path, created_at)
            .unwrap();

        let report = db.get_error_report(id).unwrap();
        assert_eq!(report.id, id);
        assert_eq!(report.report_type, report_type);
        assert_eq!(report.error_message, error_message.map(|s| s.to_string()));
        assert_eq!(report.file_path, file_path);
        assert!(!report.submitted);
    }

    #[test]
    fn test_get_all_error_reports() {
        let conn = db::initialize_in_memory().unwrap();
        let db = Database::new(conn);

        db.insert_error_report(
            "report-1",
            "crash",
            Some("Error 1"),
            "/path/1.json",
            "2026-01-28T12:00:00Z",
        )
        .unwrap();
        db.insert_error_report(
            "report-2",
            "manual",
            None,
            "/path/2.json",
            "2026-01-28T13:00:00Z",
        )
        .unwrap();

        let reports = db.get_error_reports().unwrap();
        assert_eq!(reports.len(), 2);
        // Should be ordered by most recent first
        assert_eq!(reports[0].id, "report-2");
        assert_eq!(reports[1].id, "report-1");
    }

    #[test]
    fn test_delete_error_report() {
        let conn = db::initialize_in_memory().unwrap();
        let db = Database::new(conn);

        let id = "test-report-delete";
        db.insert_error_report(
            id,
            "crash",
            None,
            "/path/report.json",
            "2026-01-28T12:00:00Z",
        )
        .unwrap();

        db.delete_error_report(id).unwrap();

        let result = db.get_error_report(id);
        assert!(result.is_err());
    }

    #[test]
    fn test_mark_submitted() {
        let conn = db::initialize_in_memory().unwrap();
        let db = Database::new(conn);

        let id = "test-report-submit";
        db.insert_error_report(
            id,
            "crash",
            None,
            "/path/report.json",
            "2026-01-28T12:00:00Z",
        )
        .unwrap();

        let submitted_at = "2026-01-28T12:30:00Z";
        db.mark_error_report_submitted(id, submitted_at).unwrap();

        let report = db.get_error_report(id).unwrap();
        assert!(report.submitted);
        assert_eq!(report.submitted_at, Some(submitted_at.to_string()));
    }

    #[test]
    fn test_mark_submitted_nonexistent_report() {
        let conn = db::initialize_in_memory().unwrap();
        let db = Database::new(conn);

        let result = db.mark_error_report_submitted("nonexistent-id", "2026-01-28T12:30:00Z");
        assert!(result.is_err());
        match result {
            Err(DbError::InvalidInput(msg)) => {
                assert!(msg.contains("Error report not found"));
            }
            _ => panic!("Expected InvalidInput error"),
        }
    }
}
