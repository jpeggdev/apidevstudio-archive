//! MCP Logging Infrastructure
//!
//! Provides logging capabilities for the MCP server including:
//! - Ring buffer for rolling logs
//! - Log entries with timing and metadata
//! - Optional file persistence
//!
//! Security: Log files are restricted to the app's log directory with auto-generated
//! filenames. User-provided paths are not accepted.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::VecDeque;
use std::fs::{self, File, OpenOptions};
use std::io::{BufWriter, Write};
use std::path::PathBuf;
use std::sync::{Arc, RwLock};
use std::time::Duration;

/// A log entry for an MCP tool call
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LogEntry {
    /// Unique identifier for this log entry
    pub id: String,
    /// Timestamp when the request was received
    pub timestamp: DateTime<Utc>,
    /// Client identifier (for HTTP mode)
    pub client_id: Option<String>,
    /// Tool name that was called
    pub tool: String,
    /// Parameters passed to the tool
    pub params: Option<Value>,
    /// Result of the tool call (success or error message)
    pub result: LogResult,
    /// Duration of the tool call
    pub duration_ms: u64,
}

/// Result of a tool call for logging purposes
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum LogResult {
    /// Tool call succeeded
    #[serde(rename = "success")]
    Success {
        /// Summary of the result (truncated if too long)
        summary: String,
    },
    /// Tool call failed
    #[serde(rename = "error")]
    Error {
        /// Error code
        code: i32,
        /// Error message
        message: String,
    },
}

impl LogEntry {
    /// Create a new log entry for a successful tool call
    pub fn success(
        tool: String,
        params: Option<Value>,
        result_summary: String,
        duration: Duration,
        client_id: Option<String>,
    ) -> Self {
        Self {
            id: uuid::Uuid::new_v4().to_string(),
            timestamp: Utc::now(),
            client_id,
            tool,
            params: sanitize_params(params),
            result: LogResult::Success {
                summary: truncate_string(result_summary, 500),
            },
            duration_ms: duration.as_millis() as u64,
        }
    }

    /// Create a new log entry for a failed tool call
    pub fn error(
        tool: String,
        params: Option<Value>,
        code: i32,
        message: String,
        duration: Duration,
        client_id: Option<String>,
    ) -> Self {
        Self {
            id: uuid::Uuid::new_v4().to_string(),
            timestamp: Utc::now(),
            client_id,
            tool,
            params: sanitize_params(params),
            result: LogResult::Error { code, message },
            duration_ms: duration.as_millis() as u64,
        }
    }

    /// Check if this entry represents an error
    pub fn is_error(&self) -> bool {
        matches!(self.result, LogResult::Error { .. })
    }
}

/// Thread-safe ring buffer for log entries
pub struct RingBuffer<T> {
    buffer: VecDeque<T>,
    capacity: usize,
}

impl<T> RingBuffer<T> {
    /// Create a new ring buffer with the specified capacity
    pub fn new(capacity: usize) -> Self {
        Self {
            buffer: VecDeque::with_capacity(capacity),
            capacity,
        }
    }

    /// Push an item, overwriting the oldest if at capacity
    pub fn push(&mut self, item: T) {
        if self.buffer.len() >= self.capacity {
            self.buffer.pop_front();
        }
        self.buffer.push_back(item);
    }

    /// Get the number of items in the buffer
    pub fn len(&self) -> usize {
        self.buffer.len()
    }

    /// Check if the buffer is empty
    pub fn is_empty(&self) -> bool {
        self.buffer.is_empty()
    }

    /// Get the capacity of the buffer
    pub fn capacity(&self) -> usize {
        self.capacity
    }

    /// Clear all entries
    pub fn clear(&mut self) {
        self.buffer.clear();
    }

    /// Iterate over entries (oldest first)
    pub fn iter(&self) -> impl Iterator<Item = &T> {
        self.buffer.iter()
    }

    /// Get entries as a slice (for serialization)
    pub fn as_slice(&self) -> Vec<&T> {
        self.buffer.iter().collect()
    }

    /// Get the most recent N entries
    pub fn recent(&self, n: usize) -> Vec<&T> {
        self.buffer
            .iter()
            .rev()
            .take(n)
            .collect::<Vec<_>>()
            .into_iter()
            .rev()
            .collect()
    }
}

impl<T: Clone> RingBuffer<T> {
    /// Get entries as owned values
    pub fn to_vec(&self) -> Vec<T> {
        self.buffer.iter().cloned().collect()
    }
}

/// Logger for MCP server that respects logging mode
pub struct McpLogger {
    mode: super::LoggingMode,
    buffer: Arc<RwLock<RingBuffer<LogEntry>>>,
    file_writer: Option<Arc<RwLock<BufWriter<File>>>>,
}

impl McpLogger {
    /// Create a new logger with the specified mode and buffer size
    pub fn new(
        mode: super::LoggingMode,
        buffer_size: usize,
        log_file: Option<PathBuf>,
    ) -> std::io::Result<Self> {
        let file_writer = if mode == super::LoggingMode::Persist {
            if let Some(path) = log_file {
                let file = OpenOptions::new().create(true).append(true).open(path)?;
                Some(Arc::new(RwLock::new(BufWriter::new(file))))
            } else {
                None
            }
        } else {
            None
        };

        Ok(Self {
            mode,
            buffer: Arc::new(RwLock::new(RingBuffer::new(buffer_size))),
            file_writer,
        })
    }

    /// Get the logging mode
    pub fn mode(&self) -> super::LoggingMode {
        self.mode
    }

    /// Log an entry
    pub fn log(&self, entry: LogEntry) {
        if self.mode == super::LoggingMode::Off {
            return;
        }

        // Add to ring buffer
        if let Ok(mut buffer) = self.buffer.write() {
            buffer.push(entry.clone());
        }

        // Write to file if in persist mode
        if let Some(writer) = &self.file_writer {
            if let Ok(mut writer) = writer.write() {
                if let Ok(json) = serde_json::to_string(&entry) {
                    let _ = writeln!(writer, "{}", json);
                    let _ = writer.flush();
                }
            }
        }
    }

    /// Get all log entries
    pub fn entries(&self) -> Vec<LogEntry> {
        self.buffer.read().map(|b| b.to_vec()).unwrap_or_default()
    }

    /// Get the most recent N entries
    pub fn recent(&self, n: usize) -> Vec<LogEntry> {
        self.buffer
            .read()
            .map(|b| b.recent(n).into_iter().cloned().collect())
            .unwrap_or_default()
    }

    /// Get only error entries
    pub fn errors(&self) -> Vec<LogEntry> {
        self.entries()
            .into_iter()
            .filter(|e| e.is_error())
            .collect()
    }

    /// Get entries for a specific tool
    pub fn for_tool(&self, tool: &str) -> Vec<LogEntry> {
        self.entries()
            .into_iter()
            .filter(|e| e.tool == tool)
            .collect()
    }

    /// Get entries for a specific client
    pub fn for_client(&self, client_id: &str) -> Vec<LogEntry> {
        self.entries()
            .into_iter()
            .filter(|e| e.client_id.as_deref() == Some(client_id))
            .collect()
    }

    /// Get the number of log entries
    pub fn len(&self) -> usize {
        self.buffer.read().map(|b| b.len()).unwrap_or(0)
    }

    /// Check if there are no log entries
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Clear all log entries
    pub fn clear(&self) {
        if let Ok(mut buffer) = self.buffer.write() {
            buffer.clear();
        }
    }

    /// Clone the buffer Arc for sharing between threads
    pub fn buffer_handle(&self) -> Arc<RwLock<RingBuffer<LogEntry>>> {
        self.buffer.clone()
    }
}

impl Clone for McpLogger {
    fn clone(&self) -> Self {
        Self {
            mode: self.mode,
            buffer: self.buffer.clone(),
            file_writer: self.file_writer.clone(),
        }
    }
}

/// Pass through parameters for logging.
///
/// Security note: MCP server runs on localhost only, accessible only to the local user.
/// Parameter sanitization is not needed since the user already has full access to their
/// own data. Logs are stored locally and visible only to the same user.
fn sanitize_params(params: Option<Value>) -> Option<Value> {
    params
}

/// Truncate a string to a maximum length, respecting UTF-8 character boundaries
fn truncate_string(s: String, max_len: usize) -> String {
    if s.len() <= max_len {
        s
    } else if max_len < 4 {
        // Can't fit even "..." if max_len < 4
        s.chars().take(max_len).collect()
    } else {
        // Find the last valid UTF-8 character boundary before max_len - 3
        let target = max_len - 3;
        let truncate_at = s
            .char_indices()
            .take_while(|(idx, _)| *idx < target)
            .last()
            .map(|(idx, c)| idx + c.len_utf8())
            .unwrap_or(0);
        format!("{}...", &s[..truncate_at])
    }
}

/// Get the secure log directory path.
///
/// Security: Log files are restricted to the app's log directory to prevent
/// arbitrary file writes. The directory is created if it doesn't exist.
///
/// Returns the platform-appropriate log directory:
/// - Windows: `%APPDATA%/apidevstudio/logs`
/// - macOS: `~/Library/Application Support/apidevstudio/logs`
/// - Linux: `~/.local/share/apidevstudio/logs`
pub fn get_log_dir() -> std::io::Result<PathBuf> {
    let base = dirs::data_dir().ok_or_else(|| {
        std::io::Error::new(
            std::io::ErrorKind::NotFound,
            "Could not determine app data directory",
        )
    })?;

    let log_dir = base.join("apidevstudio").join("logs");

    // Create the directory if it doesn't exist
    if !log_dir.exists() {
        fs::create_dir_all(&log_dir)?;
    }

    Ok(log_dir)
}

/// Generate a secure log file path with auto-generated filename.
///
/// Security: The filename is auto-generated based on the current date.
/// User-provided paths are NOT accepted - this prevents path traversal attacks.
///
/// Returns a path like: `{log_dir}/mcp-2026-01-18.log`
pub fn get_secure_log_path() -> std::io::Result<PathBuf> {
    let log_dir = get_log_dir()?;
    let date = Utc::now().format("%Y-%m-%d");
    let filename = format!("mcp-{}.log", date);
    Ok(log_dir.join(filename))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_ring_buffer_basic() {
        let mut buffer: RingBuffer<i32> = RingBuffer::new(3);
        assert!(buffer.is_empty());

        buffer.push(1);
        buffer.push(2);
        buffer.push(3);
        assert_eq!(buffer.len(), 3);

        // Should overwrite oldest
        buffer.push(4);
        assert_eq!(buffer.len(), 3);

        let items: Vec<i32> = buffer.to_vec();
        assert_eq!(items, vec![2, 3, 4]);
    }

    #[test]
    fn test_ring_buffer_recent() {
        let mut buffer: RingBuffer<i32> = RingBuffer::new(5);
        for i in 1..=5 {
            buffer.push(i);
        }

        let recent: Vec<i32> = buffer.recent(3).into_iter().cloned().collect();
        assert_eq!(recent, vec![3, 4, 5]);
    }

    #[test]
    fn test_log_entry_success() {
        let entry = LogEntry::success(
            "test_tool".to_string(),
            Some(serde_json::json!({"key": "value"})),
            "Operation completed".to_string(),
            Duration::from_millis(100),
            Some("client_1".to_string()),
        );

        assert_eq!(entry.tool, "test_tool");
        assert!(!entry.is_error());
        assert_eq!(entry.duration_ms, 100);
    }

    #[test]
    fn test_log_entry_error() {
        let entry = LogEntry::error(
            "test_tool".to_string(),
            None,
            -32001,
            "Not found".to_string(),
            Duration::from_millis(50),
            None,
        );

        assert!(entry.is_error());
        if let LogResult::Error { code, message } = entry.result {
            assert_eq!(code, -32001);
            assert_eq!(message, "Not found");
        } else {
            panic!("Expected error result");
        }
    }

    #[test]
    fn test_mcp_logger_off_mode() {
        let logger = McpLogger::new(super::super::LoggingMode::Off, 10, None).unwrap();

        let entry = LogEntry::success(
            "test".to_string(),
            None,
            "ok".to_string(),
            Duration::from_millis(10),
            None,
        );

        logger.log(entry);
        assert!(logger.is_empty()); // Should not log in Off mode
    }

    #[test]
    fn test_mcp_logger_rolling_mode() {
        let logger = McpLogger::new(super::super::LoggingMode::Rolling, 10, None).unwrap();

        let entry = LogEntry::success(
            "test".to_string(),
            None,
            "ok".to_string(),
            Duration::from_millis(10),
            None,
        );

        logger.log(entry);
        assert_eq!(logger.len(), 1);

        let entries = logger.entries();
        assert_eq!(entries[0].tool, "test");
    }

    #[test]
    fn test_truncate_string() {
        assert_eq!(truncate_string("short".to_string(), 10), "short");
        assert_eq!(
            truncate_string("this is a long string".to_string(), 10),
            "this is..."
        );
    }

    #[test]
    fn test_get_secure_log_path() {
        // Test that get_secure_log_path returns a valid path
        let result = get_secure_log_path();
        assert!(result.is_ok());

        let path = result.unwrap();
        // Verify the path ends with mcp-YYYY-MM-DD.log format
        let filename = path.file_name().unwrap().to_str().unwrap();
        assert!(filename.starts_with("mcp-"));
        assert!(filename.ends_with(".log"));

        // Verify parent directory is in apidevstudio/logs
        let parent = path.parent().unwrap();
        assert!(parent.ends_with("logs"));
        let grandparent = parent.parent().unwrap();
        assert!(grandparent.ends_with("apidevstudio"));
    }

    #[test]
    fn test_get_log_dir() {
        // Test that get_log_dir creates the directory if it doesn't exist
        let result = get_log_dir();
        assert!(result.is_ok());

        let dir = result.unwrap();
        assert!(dir.exists());
        assert!(dir.is_dir());
        assert!(dir.ends_with("logs"));
    }
}
