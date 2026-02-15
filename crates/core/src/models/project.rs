use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Project {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub port: u16,
    pub is_running: bool,
    pub archived: bool,
    pub settings: ProjectSettings,
    pub path: String,
    pub default_environment_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectSettings {
    pub cors: CorsSettings,
    pub https: HttpsSettings,
    pub logging: LoggingSettings,
    #[serde(default)]
    pub webhook: WebhookSettings,
    /// Path to an OpenAPI spec file for contract validation (Pro feature)
    #[serde(default)]
    pub contract_spec_path: Option<String>,
    /// Source URL if the contract spec was imported from a URL
    #[serde(default)]
    pub contract_spec_url: Option<String>,
    /// SHA-256 hash of the contract spec content at import time (for drift detection)
    #[serde(default)]
    pub contract_spec_hash: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WebhookSettings {
    /// Timeout in milliseconds for webhook forwarding requests (default: 30000ms = 30 seconds)
    pub timeout_ms: u64,
}

impl Default for WebhookSettings {
    fn default() -> Self {
        Self {
            timeout_ms: 30_000, // 30 seconds default
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CorsSettings {
    pub enabled: bool,
    // Note: origins field removed - CORS always allows all origins when enabled
    // This is intentional for a local dev tool (see docs/security/security-decisions.md)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HttpsSettings {
    pub enabled: bool,
    pub cert_path: Option<String>,
    pub key_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoggingSettings {
    pub enabled: bool,
    pub max_requests: usize,
}

impl Default for ProjectSettings {
    fn default() -> Self {
        Self {
            cors: CorsSettings { enabled: true },
            https: HttpsSettings {
                enabled: false,
                cert_path: None,
                key_path: None,
            },
            logging: LoggingSettings {
                enabled: true,
                max_requests: 10000,
            },
            webhook: WebhookSettings::default(),
            contract_spec_path: None,
            contract_spec_url: None,
            contract_spec_hash: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct UpdateProjectData {
    pub name: Option<String>,
    pub description: Option<String>,
    pub port: Option<u16>,
    pub settings: Option<ProjectSettings>,
    pub path: Option<String>,
    pub default_environment_id: Option<Option<String>>,
}

/// Subset of Project fields for project.json file (excludes id, is_running, timestamps)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectFile {
    pub name: String,
    pub description: Option<String>,
    pub port: u16,
    pub settings: ProjectSettings,
}
