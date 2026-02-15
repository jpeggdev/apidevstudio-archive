use apidevstudio_core::{error_reporting::ErrorReport, Database};
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;

use super::generator::ReportGenerator;

pub struct ReportStorage {
    db: Arc<Database>,
    reports_dir: PathBuf,
}

impl ReportStorage {
    /// Create a new ReportStorage instance
    ///
    /// Creates the error_reports directory if it doesn't exist
    pub fn new(db: Arc<Database>, app_data_dir: PathBuf) -> Result<Self, String> {
        let mut reports_dir = app_data_dir;
        reports_dir.push("error_reports");

        // Create directory if it doesn't exist
        fs::create_dir_all(&reports_dir)
            .map_err(|e| format!("Failed to create error_reports directory: {}", e))?;

        Ok(Self { db, reports_dir })
    }

    /// Save an error report to disk and database
    ///
    /// Creates a subdirectory for the report and saves both JSON and Markdown formats
    /// Returns the report ID on success
    pub fn save_report(&self, report: &ErrorReport) -> Result<String, String> {
        let report_id = report.report_id.clone();

        // Create report-specific directory
        let report_dir = self.reports_dir.join(&report_id);
        fs::create_dir_all(&report_dir)
            .map_err(|e| format!("Failed to create report directory: {}", e))?;

        // Save JSON file
        let json_path = report_dir.join("report.json");
        let json_content = ReportGenerator::to_json(report)
            .map_err(|e| format!("Failed to serialize report to JSON: {}", e))?;
        fs::write(&json_path, json_content)
            .map_err(|e| format!("Failed to write JSON file: {}", e))?;

        // Save Markdown file
        let md_path = report_dir.join("report.md");
        let md_content = ReportGenerator::to_markdown(report);
        fs::write(&md_path, md_content)
            .map_err(|e| format!("Failed to write Markdown file: {}", e))?;

        // Insert metadata into database
        let report_type = format!("{:?}", report.report_type);
        let error_message = if report.error.message.is_empty() {
            None
        } else {
            Some(report.error.message.as_str())
        };

        self.db
            .insert_error_report(
                &report_id,
                &report_type,
                error_message,
                json_path
                    .to_str()
                    .ok_or_else(|| "Failed to convert path to string".to_string())?,
                &report.timestamp,
            )
            .map_err(|e| format!("Failed to insert error report metadata: {}", e))?;

        Ok(report_id)
    }

    /// Get the path to a report's directory
    pub fn get_report_dir(&self, report_id: &str) -> Result<PathBuf, String> {
        // Validate UUID format to prevent path traversal
        uuid::Uuid::parse_str(report_id)
            .map_err(|_| format!("Invalid report ID: must be a valid UUID"))?;
        Ok(self.reports_dir.join(report_id))
    }

    /// Get the path to a report's JSON file
    pub fn get_json_path(&self, report_id: &str) -> Result<PathBuf, String> {
        Ok(self.get_report_dir(report_id)?.join("report.json"))
    }

    /// Get the path to a report's Markdown file
    pub fn get_markdown_path(&self, report_id: &str) -> Result<PathBuf, String> {
        Ok(self.get_report_dir(report_id)?.join("report.md"))
    }

    /// Read a report file (JSON or Markdown)
    pub fn read_report_file(&self, report_id: &str, format: &str) -> Result<String, String> {
        let file_path = match format {
            "json" => self.get_json_path(report_id)?,
            "markdown" | "md" => self.get_markdown_path(report_id)?,
            _ => {
                return Err(format!(
                    "Invalid format: {}. Expected 'json' or 'markdown'",
                    format
                ))
            }
        };

        fs::read_to_string(&file_path).map_err(|e| format!("Failed to read report file: {}", e))
    }

    /// Delete a report from disk and database
    pub fn delete_report(&self, report_id: &str) -> Result<(), String> {
        // Delete from database first
        self.db
            .delete_error_report(report_id)
            .map_err(|e| format!("Failed to delete error report from database: {}", e))?;

        // Delete directory from disk
        let report_dir = self.get_report_dir(report_id)?;
        if report_dir.exists() {
            fs::remove_dir_all(&report_dir)
                .map_err(|e| format!("Failed to delete report directory: {}", e))?;
        }

        Ok(())
    }
    /// Delete all reports from disk and database
    pub fn delete_all_reports(&self) -> Result<u32, String> {
        let ids = self
            .db
            .delete_all_error_reports()
            .map_err(|e| format!("Failed to delete error reports from database: {}", e))?;

        let count = ids.len() as u32;

        for id in &ids {
            // Validate UUID before constructing path
            if uuid::Uuid::parse_str(id).is_ok() {
                let report_dir = self.reports_dir.join(id);
                if report_dir.exists() {
                    let _ = fs::remove_dir_all(&report_dir);
                }
            }
        }

        Ok(count)
    }
}

// Tests are omitted from src-tauri as they require test-utils feature from core.
// The core database tests in crates/core/src/db/error_reports.rs validate the database operations.
// Integration tests for storage would go in tests/ directory if needed.
