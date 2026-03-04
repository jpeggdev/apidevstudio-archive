use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub theme: String,
    pub default_port: u16,
    pub close_to_tray: bool,
    pub minimize_on_start: bool,
    pub scrollbar_always_visible: bool,
    pub confirm_before_delete: bool,
    pub animations_enabled: bool,
    // Color scheme settings
    pub dark_color_scheme: String,
    pub light_color_scheme: String,
    pub adaptive_time_enabled: bool,
    pub adaptive_battery_enabled: bool,
    // Update settings
    pub check_updates_on_launch: bool,
    pub auto_download_updates: bool,
    pub auto_install_updates: bool,
    // Startup
    pub start_on_boot: bool,
    // MCP Server settings
    pub mcp_port: u16,
    pub mcp_auto_start: bool,
    pub mcp_logging_mode: String,
    // License settings
    pub license_key: Option<String>,
    pub license_email: Option<String>,
    pub license_status: String,
    pub license_activated_at: Option<String>,
    pub machine_id: Option<String>,
    // Developer settings
    pub developer_mode: bool,
    pub error_reporting_enabled: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: "dark".to_string(),
            default_port: 3001,
            close_to_tray: false,
            minimize_on_start: false,
            scrollbar_always_visible: false,
            confirm_before_delete: true,
            animations_enabled: true,
            // Color scheme defaults
            dark_color_scheme: "nord".to_string(),
            light_color_scheme: "warm-sand".to_string(),
            adaptive_time_enabled: false,
            adaptive_battery_enabled: false,
            // Update settings
            check_updates_on_launch: true,
            auto_download_updates: true,
            auto_install_updates: false,
            // Startup
            start_on_boot: false,
            // MCP defaults
            mcp_port: 3100,
            mcp_auto_start: false,
            mcp_logging_mode: "rolling".to_string(),
            // License defaults
            license_key: None,
            license_email: None,
            license_status: "free".to_string(),
            license_activated_at: None,
            machine_id: None,
            // Developer defaults
            developer_mode: false,
            error_reporting_enabled: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct UpdateSettingsData {
    pub theme: Option<String>,
    pub default_port: Option<u16>,
    pub close_to_tray: Option<bool>,
    pub minimize_on_start: Option<bool>,
    pub scrollbar_always_visible: Option<bool>,
    pub confirm_before_delete: Option<bool>,
    pub animations_enabled: Option<bool>,
    // Color scheme settings
    pub dark_color_scheme: Option<String>,
    pub light_color_scheme: Option<String>,
    pub adaptive_time_enabled: Option<bool>,
    pub adaptive_battery_enabled: Option<bool>,
    // Update settings
    pub check_updates_on_launch: Option<bool>,
    pub auto_download_updates: Option<bool>,
    pub auto_install_updates: Option<bool>,
    // Startup
    pub start_on_boot: Option<bool>,
    // MCP Server settings
    pub mcp_port: Option<u16>,
    pub mcp_auto_start: Option<bool>,
    pub mcp_logging_mode: Option<String>,
    // Developer settings
    pub developer_mode: Option<bool>,
    pub error_reporting_enabled: Option<bool>,
}

/// License information returned to the frontend
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LicenseInfo {
    pub status: String, // "free" or "pro"
    pub key: Option<String>,
    pub email: Option<String>,
    pub activated_at: Option<String>,
    pub machine_id: String,
    pub limits: LicenseLimits,
}

/// Limits based on license status
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LicenseLimits {
    pub max_projects: Option<u32>,  // None = unlimited
    pub max_endpoints: Option<u32>, // None = unlimited
    pub max_requests: Option<u32>,  // None = unlimited
}

impl LicenseLimits {
    pub fn free() -> Self {
        Self {
            max_projects: Some(3),
            max_endpoints: Some(10),
            max_requests: Some(500),
        }
    }

    pub fn pro() -> Self {
        Self {
            max_projects: None,
            max_endpoints: None,
            max_requests: None,
        }
    }
}

/// Response from license activation API
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LicenseActivationResponse {
    pub success: bool,
    pub license: Option<LicenseData>,
    pub error: Option<String>,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LicenseData {
    pub key: String,
    pub email: String,
    pub activated_at: String,
}
