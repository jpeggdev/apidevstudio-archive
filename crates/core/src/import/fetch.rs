//! URL fetching for OpenAPI specs

use crate::validation::{validate_url_not_private, SsrfError};
use reqwest::header::{ACCEPT, USER_AGENT};
use std::time::Duration;
use thiserror::Error;

/// Default timeout for fetching URLs
const DEFAULT_TIMEOUT_SECS: u64 = 30;

/// User agent for requests
const USER_AGENT_VALUE: &str = "API-Dev-Studio/0.1.0";

/// Error type for fetch operations
#[derive(Debug, Error)]
pub enum FetchError {
    #[error("Invalid URL: {0}")]
    InvalidUrl(String),

    #[error("HTTP error: {status} - {message}")]
    HttpError { status: u16, message: String },

    #[error("Request failed: {0}")]
    RequestFailed(#[from] reqwest::Error),

    #[error("Unsupported content type: {0}")]
    UnsupportedContentType(String),

    #[error("Timeout after {0} seconds")]
    Timeout(u64),

    #[error("{0}")]
    SsrfBlocked(#[from] SsrfError),
}

/// Options for fetching OpenAPI specs from URLs
#[derive(Debug, Clone)]
pub struct FetchOptions {
    /// Timeout in seconds (default: 30)
    pub timeout_secs: u64,
    /// Custom user agent (optional)
    pub user_agent: Option<String>,
}

impl Default for FetchOptions {
    fn default() -> Self {
        Self {
            timeout_secs: DEFAULT_TIMEOUT_SECS,
            user_agent: None,
        }
    }
}

/// Check if a string looks like a URL
pub fn is_url(source: &str) -> bool {
    source.starts_with("http://") || source.starts_with("https://")
}

/// Convert hosting platform blob/view URLs to raw content URLs.
///
/// Handles GitHub, GitLab, and Bitbucket blob URLs that return HTML pages
/// instead of raw file content.
fn normalize_to_raw_url(url: &str) -> String {
    // GitHub: github.com/{owner}/{repo}/blob/{branch}/{path}
    //      -> raw.githubusercontent.com/{owner}/{repo}/{branch}/{path}
    if let Some(rest) = url
        .strip_prefix("https://github.com/")
        .or_else(|| url.strip_prefix("http://github.com/"))
    {
        if let Some(blob_pos) = rest.find("/blob/") {
            let (owner_repo, after_blob) = rest.split_at(blob_pos);
            let branch_and_path = &after_blob["/blob/".len()..];
            return format!(
                "https://raw.githubusercontent.com/{}/{}",
                owner_repo, branch_and_path
            );
        }
    }

    // GitLab: gitlab.com/{owner}/{repo}/-/blob/{branch}/{path}
    //      -> gitlab.com/{owner}/{repo}/-/raw/{branch}/{path}
    if url.contains("gitlab.com/") || url.contains("gitlab.") {
        if let Some(blob_pos) = url.find("/-/blob/") {
            let mut normalized = url.to_string();
            normalized.replace_range(blob_pos..blob_pos + "/-/blob/".len(), "/-/raw/");
            return normalized;
        }
    }

    // Bitbucket: bitbucket.org/{owner}/{repo}/src/{branch}/{path}
    //         -> bitbucket.org/{owner}/{repo}/raw/{branch}/{path}
    if url.contains("bitbucket.org/") {
        if let Some(src_pos) = url.find("/src/") {
            let mut normalized = url.to_string();
            normalized.replace_range(src_pos..src_pos + "/src/".len(), "/raw/");
            return normalized;
        }
    }

    url.to_string()
}

/// Fetch an OpenAPI spec from a URL
///
/// Returns the raw content as a string. The content can be either YAML or JSON.
///
/// Automatically converts GitHub, GitLab, and Bitbucket blob URLs to their raw
/// content equivalents so users can paste URLs directly from the browser.
///
/// # Security
///
/// This function blocks requests to private/internal IP addresses to prevent SSRF attacks:
/// - Localhost (127.0.0.0/8, ::1)
/// - Private networks (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16)
/// - Link-local addresses (169.254.0.0/16)
///
/// DNS resolution is performed to check the actual IP, preventing DNS rebinding attacks.
pub async fn fetch_openapi_from_url(
    url: &str,
    options: Option<FetchOptions>,
) -> Result<String, FetchError> {
    let options = options.unwrap_or_default();

    // Normalize hosting platform URLs to raw content URLs
    let url = normalize_to_raw_url(url);

    // Validate URL
    let parsed_url =
        url::Url::parse(&url).map_err(|e| FetchError::InvalidUrl(e.to_string()))?;

    // Only allow http and https
    if parsed_url.scheme() != "http" && parsed_url.scheme() != "https" {
        return Err(FetchError::InvalidUrl(format!(
            "Unsupported scheme: {}. Only http and https are supported.",
            parsed_url.scheme()
        )));
    }

    // SSRF protection: block private/internal addresses
    // Get validated addresses to pin DNS and prevent TOCTOU attacks
    let validated = validate_url_not_private(&url)?;

    // Build the client with timeout and pinned DNS
    let mut client_builder =
        reqwest::Client::builder().timeout(Duration::from_secs(options.timeout_secs));

    // Pin all validated addresses for this host
    for addr in &validated.validated_addrs {
        client_builder = client_builder.resolve(&validated.host, *addr);
    }

    let client = client_builder.build().map_err(FetchError::RequestFailed)?;

    // Make the request
    let user_agent = options.user_agent.as_deref().unwrap_or(USER_AGENT_VALUE);

    let response = client
        .get(url)
        .header(USER_AGENT, user_agent)
        .header(
            ACCEPT,
            "application/json, application/yaml, application/x-yaml, text/yaml, */*",
        )
        .send()
        .await
        .map_err(|e| {
            if e.is_timeout() {
                FetchError::Timeout(options.timeout_secs)
            } else {
                FetchError::RequestFailed(e)
            }
        })?;

    // Check status
    let status = response.status();
    if !status.is_success() {
        return Err(FetchError::HttpError {
            status: status.as_u16(),
            message: status
                .canonical_reason()
                .unwrap_or("Unknown error")
                .to_string(),
        });
    }

    // Get content
    let content = response.text().await.map_err(FetchError::RequestFailed)?;

    Ok(content)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_url() {
        assert!(is_url("https://example.com/openapi.json"));
        assert!(is_url("http://localhost:3000/api/spec.yaml"));
        assert!(!is_url("/path/to/file.json"));
        assert!(!is_url("./relative/path.yaml"));
        assert!(!is_url("C:\\Windows\\path.json"));
    }

    #[test]
    fn test_fetch_options_default() {
        let options = FetchOptions::default();
        assert_eq!(options.timeout_secs, 30);
        assert!(options.user_agent.is_none());
    }

    #[test]
    fn test_normalize_github_blob_url() {
        assert_eq!(
            normalize_to_raw_url(
                "https://github.com/stripe/openapi/blob/master/openapi/spec3.json"
            ),
            "https://raw.githubusercontent.com/stripe/openapi/master/openapi/spec3.json"
        );
    }

    #[test]
    fn test_normalize_github_blob_url_with_branch() {
        assert_eq!(
            normalize_to_raw_url(
                "https://github.com/owner/repo/blob/main/path/to/openapi.yaml"
            ),
            "https://raw.githubusercontent.com/owner/repo/main/path/to/openapi.yaml"
        );
    }

    #[test]
    fn test_normalize_gitlab_blob_url() {
        assert_eq!(
            normalize_to_raw_url(
                "https://gitlab.com/owner/repo/-/blob/main/openapi.json"
            ),
            "https://gitlab.com/owner/repo/-/raw/main/openapi.json"
        );
    }

    #[test]
    fn test_normalize_bitbucket_src_url() {
        assert_eq!(
            normalize_to_raw_url(
                "https://bitbucket.org/owner/repo/src/main/openapi.json"
            ),
            "https://bitbucket.org/owner/repo/raw/main/openapi.json"
        );
    }

    #[test]
    fn test_normalize_already_raw_url() {
        let raw = "https://raw.githubusercontent.com/stripe/openapi/master/openapi/spec3.json";
        assert_eq!(normalize_to_raw_url(raw), raw);
    }

    #[test]
    fn test_normalize_plain_url_unchanged() {
        let url = "https://api.example.com/openapi.json";
        assert_eq!(normalize_to_raw_url(url), url);
    }
}
