use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Request {
    pub id: String,
    pub project_id: String,
    pub endpoint_id: Option<String>,
    pub method: String,
    pub path: String,
    pub query: HashMap<String, String>,
    pub headers: HashMap<String, String>,
    pub body: Option<String>,
    pub status_code: u16,
    pub response_headers: HashMap<String, String>,
    pub response_body: Option<String>,
    /// Direct connection IP address (from the socket)
    pub ip: String,
    /// X-Forwarded-For header value (if present, for informational display)
    pub forwarded_for: Option<String>,
    pub session_id: Option<String>,
    pub duration: u64,
    pub is_starred: bool,
    pub tags: Vec<String>,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoggedRequest {
    pub project_id: String,
    pub endpoint_id: Option<String>,
    pub method: String,
    pub path: String,
    pub query: HashMap<String, String>,
    pub headers: HashMap<String, String>,
    pub body: Option<String>,
    pub status_code: u16,
    pub response_headers: HashMap<String, String>,
    pub response_body: Option<String>,
    /// Direct connection IP address (from the socket)
    pub ip: String,
    /// X-Forwarded-For header value (if present, for informational display)
    pub forwarded_for: Option<String>,
    pub session_id: Option<String>,
    pub duration: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecordingSession {
    pub session_id: String,
    pub request_count: usize,
    pub first_timestamp: String,
    pub last_timestamp: String,
    pub endpoint_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RequestFilters {
    pub method: Option<String>,
    pub status_code: Option<String>,
    pub starred_only: bool,
    pub limit: usize,
}

impl Default for RequestFilters {
    fn default() -> Self {
        Self {
            method: None,
            status_code: None,
            starred_only: false,
            limit: 100,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReplayConfig {
    pub target_url: String,
    pub session_id: String,
    pub speed: f64,
    #[serde(default)]
    pub headers: HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReplayResult {
    pub total: usize,
    pub completed: usize,
    pub failed: usize,
    pub results: Vec<ReplayStepResult>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReplayStepResult {
    pub recording_id: String,
    pub method: String,
    pub path: String,
    pub expected_status: u16,
    pub actual_status: Option<u16>,
    pub success: bool,
    pub error: Option<String>,
    pub duration_ms: u64,
}
