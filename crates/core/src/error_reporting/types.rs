use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ErrorReport {
    pub report_id: String,
    pub report_type: ErrorReportType,
    pub timestamp: String,
    pub developer_mode: bool,
    pub app: AppMetadata,
    pub context: UserContext,
    pub error: ErrorDetails,
    pub state: ApplicationState,
    pub breadcrumbs: Breadcrumbs,
    pub http_activity: HttpActivity,
    pub diagnostics: SystemDiagnostics,
    pub logs: Logs,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorReportType {
    Crash,
    Manual,
    Panic,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppMetadata {
    pub version: String,
    pub versions: Versions,
    pub build: BuildInfo,
    pub platform: PlatformInfo,
    pub uptime_seconds: u64,
    pub installation_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Versions {
    pub gui: String,
    pub cli: String,
    pub core: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BuildInfo {
    pub mode: String,
    pub commit_hash: Option<String>,
    pub build_date: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlatformInfo {
    pub os: String,
    pub os_version: String,
    pub arch: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserContext {
    pub current_screen: String,
    pub selected_project_id: Option<String>,
    pub selected_endpoint_id: Option<String>,
    pub last_action: String,
    pub navigation_history: Vec<NavigationEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NavigationEntry {
    pub screen: String,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ErrorDetails {
    pub error_type: String,
    pub message: String,
    pub stack_trace: Option<String>,
    pub error_chain: Option<Vec<String>>,
    pub source_location: Option<SourceLocation>,
    pub thread_name: Option<String>,
    pub command_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SourceLocation {
    pub file: String,
    pub line: u32,
    pub column: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApplicationState {
    pub projects: Vec<ProjectSummary>,
    pub active_project: Option<ProjectDetails>,
    pub current_endpoint: Option<EndpointSummary>,
    pub app_settings: AppSettingsSummary,
    pub servers: Vec<ServerStatus>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectSummary {
    pub id: String,
    pub name: String,
    pub port: u16,
    pub is_running: bool,
    pub endpoint_count: usize,
    pub request_count: usize,
    pub settings: HashMap<String, serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectDetails {
    pub id: String,
    pub name: String,
    pub description: String,
    pub port: u16,
    pub is_running: bool,
    pub server_uptime_seconds: Option<u64>,
    pub settings: HashMap<String, serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EndpointSummary {
    pub id: String,
    pub endpoint_type: String,
    pub method: String,
    pub path: String,
    pub enabled: bool,
    pub response_size_bytes: Option<usize>,
    pub variation_count: Option<usize>,
    pub has_delay: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettingsSummary {
    pub theme: String,
    pub default_port: u16,
    pub close_to_tray: bool,
    pub minimize_on_start: bool,
    pub autostart: bool,
    pub license_tier: Option<String>,
    pub developer_mode: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerStatus {
    pub project_id: String,
    pub port: u16,
    pub is_running: bool,
    pub pid: Option<u32>,
    pub uptime_seconds: Option<u64>,
    pub last_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Breadcrumbs {
    pub tauri_commands: Vec<CommandBreadcrumb>,
    pub database_operations: Vec<DatabaseBreadcrumb>,
    pub server_events: Vec<ServerEvent>,
    pub endpoint_changes: Vec<EndpointChange>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommandBreadcrumb {
    pub command: String,
    pub duration_ms: u64,
    pub success: bool,
    pub error_message: Option<String>,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DatabaseBreadcrumb {
    pub table: String,
    pub operation: String,
    pub duration_ms: u64,
    pub rows_affected: Option<usize>,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerEvent {
    pub project_id: String,
    pub event: String,
    pub details: Option<String>,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EndpointChange {
    pub endpoint_id: String,
    pub action: String,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HttpActivity {
    pub recent_requests: Vec<HttpRequest>,
    pub recent_responses: Vec<HttpResponse>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HttpRequest {
    pub method: String,
    pub path: String,
    pub status: u16,
    pub duration_ms: u64,
    pub endpoint_id: Option<String>,
    pub is_recording: bool,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HttpResponse {
    pub status: u16,
    pub duration_ms: u64,
    pub endpoint_matched: bool,
    pub response_size_bytes: usize,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SystemDiagnostics {
    pub database: DatabaseDiagnostics,
    pub filesystem: FilesystemDiagnostics,
    pub network: NetworkDiagnostics,
    pub performance: Option<PerformanceDiagnostics>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DatabaseDiagnostics {
    pub project_db_size_bytes: u64,
    pub local_db_size_bytes: u64,
    pub table_counts: HashMap<String, usize>,
    pub integrity_ok: bool,
    pub lock_status: String,
    pub waiting_operations: Option<usize>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilesystemDiagnostics {
    pub project_directory: String,
    pub can_read: bool,
    pub can_write: bool,
    pub disk_space_available_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NetworkDiagnostics {
    pub ports_in_use: Vec<u16>,
    pub port_conflicts: Vec<PortConflict>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortConflict {
    pub port: u16,
    pub project_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PerformanceDiagnostics {
    pub memory_usage_bytes: Option<u64>,
    pub cpu_usage_percent: Option<f32>,
    pub slow_operations: Vec<SlowOperation>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SlowOperation {
    pub operation: String,
    pub duration_ms: u64,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Logs {
    pub mcp_logs: Vec<serde_json::Value>,
    pub app_logs: Vec<AppLogEntry>,
    pub console_logs: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppLogEntry {
    pub level: String,
    pub message: String,
    pub source: String,
    pub timestamp: String,
}
