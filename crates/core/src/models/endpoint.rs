use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum EndpointType {
    Mock,
    Webhook,
    Proxy,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum HttpMethod {
    GET,
    POST,
    PUT,
    PATCH,
    DELETE,
    OPTIONS,
    HEAD,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Endpoint {
    pub id: String,
    pub project_id: String,
    #[serde(rename = "type")]
    pub endpoint_type: EndpointType,
    pub name: String,
    pub path: String,
    pub method: HttpMethod,
    pub enabled: bool,
    pub config: EndpointConfig,
    pub operation_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum EndpointConfig {
    Mock { response: ResponseConfig },
    Webhook { webhook: WebhookConfig },
    Proxy { proxy: ProxyConfig },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResponseConfig {
    #[serde(rename = "type")]
    pub response_type: ResponseType,
    pub status_code: u16,
    pub headers: HashMap<String, String>,
    pub body: String,
    pub delay: Option<u64>,
    pub variations: Option<Vec<ResponseVariation>>,
    /// Enable strict template mode (default: true). When true, missing variables cause errors.
    /// Set to false if you need optional/conditional template variables.
    #[serde(default = "default_strict_templates")]
    pub strict_templates: bool,
    #[serde(default)]
    pub callbacks: Option<Vec<CallbackConfig>>,
}

fn default_strict_templates() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ResponseType {
    Static,
    Sequential,
    Random,
    Conditional,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResponseVariation {
    pub id: String,
    pub status_code: u16,
    pub headers: HashMap<String, String>,
    pub body: String,
    pub delay: Option<u64>,
    pub weight: Option<u8>,
    pub condition: Option<String>,
    #[serde(default)]
    pub callbacks: Option<Vec<CallbackConfig>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CallbackConfig {
    pub delay_ms: u64,
    pub url: String,
    pub method: String,
    #[serde(default)]
    pub headers: HashMap<String, String>,
    #[serde(default)]
    pub body: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WebhookConfig {
    pub forward_to: Option<String>,
    pub forward_headers: bool,
    pub auto_respond: bool,
    pub response_body: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProxyConfig {
    pub target_url: String,
    pub change_origin: bool,
    pub preserve_host_header: bool,
    pub follow_redirects: bool,
    /// Maximum number of redirects to follow (default: 10).
    /// Redirects are validated against SSRF blocklist to prevent redirect-based attacks.
    #[serde(default = "default_max_redirects")]
    pub max_redirects: u32,
    pub timeout: u64,
    pub record_responses: bool,
    pub auth: Option<ProxyAuth>,
    // New fields for mock mode
    #[serde(default)]
    pub mode: ProxyMode,
    #[serde(default)]
    pub mock_selection: MockSelection,
    pub mock_match: Option<MockMatchConfig>,
    /// Optional path rewrite template for live proxy mode.
    /// Supports `{param}` substitution from extracted path parameters
    /// and `{{env.VAR}}` for environment variables.
    /// When set, replaces ctx.path in the forwarded URL.
    #[serde(default)]
    pub path_rewrite: Option<String>,
}

fn default_max_redirects() -> u32 {
    10
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProxyAuth {
    #[serde(rename = "type")]
    pub auth_type: ProxyAuthType,
    pub token: Option<String>,
    pub username: Option<String>,
    pub password: Option<String>,
    pub header_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ProxyAuthType {
    Bearer,
    Basic,
    ApiKey,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum ProxyMode {
    #[default]
    Live,
    Mock,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum MockSelection {
    #[default]
    MostRecent,
    Random,
    Sequential,
    MatchField,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MockMatchConfig {
    pub request_field: String,
    pub response_field: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NewEndpoint {
    pub project_id: String,
    #[serde(rename = "type")]
    pub endpoint_type: EndpointType,
    pub name: String,
    pub path: String,
    pub method: HttpMethod,
    pub config: EndpointConfig,
    pub operation_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct UpdateEndpointData {
    pub name: Option<String>,
    pub path: Option<String>,
    pub method: Option<HttpMethod>,
    pub enabled: Option<bool>,
    pub config: Option<EndpointConfig>,
}
