//! Privacy Redaction Module
//!
//! Sanitizes sensitive data from error reports before submission.
//! Redacts headers, API keys, passwords, emails, and other sensitive patterns.

use regex::Regex;
use serde_json::Value;
use std::sync::OnceLock;

/// Privacy redactor for error reports
pub struct PrivacyRedactor {
    developer_mode: bool,
}

impl PrivacyRedactor {
    /// Create a new privacy redactor
    ///
    /// # Arguments
    /// * `developer_mode` - If true, preserves more data for debugging
    pub fn new(developer_mode: bool) -> Self {
        Self { developer_mode }
    }

    /// Redact sensitive headers from JSON string
    ///
    /// Redacts: Authorization, X-API-Key, Cookie, X-Auth-Token
    pub fn redact_headers(&self, headers_json: &str) -> String {
        let sensitive_headers = [
            "authorization",
            "x-api-key",
            "cookie",
            "x-auth-token",
            "x-csrf-token",
            "api-key",
            "apikey",
        ];

        // Try to parse as JSON for better handling
        if let Ok(mut headers_value) = serde_json::from_str::<Value>(headers_json) {
            if let Some(obj) = headers_value.as_object_mut() {
                for key in obj.keys().cloned().collect::<Vec<_>>() {
                    if sensitive_headers
                        .iter()
                        .any(|h| key.to_lowercase().contains(h))
                    {
                        obj.insert(key, Value::String("[REDACTED]".to_string()));
                    }
                }
            }
            serde_json::to_string(&headers_value).unwrap_or_else(|_| headers_json.to_string())
        } else {
            // Fallback to regex-based replacement for plain text
            let mut result = headers_json.to_string();
            for header in &sensitive_headers {
                // Match: "header": "value" or header: value
                let pattern = format!(r#"(?i)("{}"\s*:\s*")[^"]*""#, regex::escape(header));
                if let Ok(re) = Regex::new(&pattern) {
                    result = re.replace_all(&result, r#"$1[REDACTED]""#).to_string();
                }
            }
            result
        }
    }

    /// Redact sensitive query parameters from URLs
    ///
    /// Redacts: api_key, token, password, secret, access_token
    pub fn redact_query_params(&self, url: &str) -> String {
        static QUERY_PARAM_REGEX: OnceLock<Regex> = OnceLock::new();
        let re = QUERY_PARAM_REGEX.get_or_init(|| {
            Regex::new(r"(?i)(api_key|token|password|secret|access_token|apikey|auth)=([^&\s]*)")
                .unwrap()
        });

        re.replace_all(url, "$1=[REDACTED]").to_string()
    }

    /// Redact email addresses (unless developer mode)
    pub fn redact_emails(&self, text: &str) -> String {
        if self.developer_mode {
            return text.to_string();
        }

        static EMAIL_REGEX: OnceLock<Regex> = OnceLock::new();
        let re = EMAIL_REGEX.get_or_init(|| {
            Regex::new(r"\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b").unwrap()
        });

        re.replace_all(text, "[EMAIL_REDACTED]").to_string()
    }

    /// Redact API keys and secret tokens
    ///
    /// Patterns:
    /// - Stripe keys: sk_live_... or sk_test_...
    /// - Bearer tokens
    /// - Generic hex API keys (32+ chars)
    /// - Base64-like secrets (40+ chars)
    pub fn redact_secrets(&self, text: &str) -> String {
        let mut result = text.to_string();

        // Stripe keys
        static STRIPE_REGEX: OnceLock<Regex> = OnceLock::new();
        let stripe_re =
            STRIPE_REGEX.get_or_init(|| Regex::new(r"\bsk_(live|test)_[a-zA-Z0-9]+\b").unwrap());
        result = stripe_re
            .replace_all(&result, "[STRIPE_KEY_REDACTED]")
            .to_string();

        // Bearer tokens (capture "Bearer " prefix to keep it)
        static BEARER_REGEX: OnceLock<Regex> = OnceLock::new();
        let bearer_re =
            BEARER_REGEX.get_or_init(|| Regex::new(r"Bearer\s+[a-zA-Z0-9._-]{20,}").unwrap());
        result = bearer_re
            .replace_all(&result, "Bearer [REDACTED]")
            .to_string();

        // Generic API keys (hex patterns 32+ chars)
        static HEX_KEY_REGEX: OnceLock<Regex> = OnceLock::new();
        let hex_re = HEX_KEY_REGEX.get_or_init(|| Regex::new(r"\b[a-f0-9]{32,}\b").unwrap());
        result = hex_re
            .replace_all(&result, "[API_KEY_REDACTED]")
            .to_string();

        // Base64-like secrets (alphanumeric + / + = , 40+ chars)
        static BASE64_SECRET_REGEX: OnceLock<Regex> = OnceLock::new();
        let base64_re = BASE64_SECRET_REGEX
            .get_or_init(|| Regex::new(r"\b[a-zA-Z0-9+/]{40,}={0,2}\b").unwrap());
        result = base64_re
            .replace_all(&result, "[SECRET_REDACTED]")
            .to_string();

        // Password patterns: password=value or "password": "value"
        static PASSWORD_REGEX: OnceLock<Regex> = OnceLock::new();
        let password_re = PASSWORD_REGEX
            .get_or_init(|| Regex::new(r#"(?i)(password["']?\s*[:=]\s*["']?)[^\s"',}]+"#).unwrap());
        result = password_re.replace_all(&result, "$1[REDACTED]").to_string();

        result
    }

    /// Redact project names (unless developer mode)
    ///
    /// Note: This requires the actual project name to be passed in.
    /// In practice, you'd get this from the state collector.
    pub fn redact_project_name(&self, text: &str, project_name: &str, project_id: &str) -> String {
        if self.developer_mode || project_name.is_empty() {
            return text.to_string();
        }

        text.replace(project_name, &format!("[PROJECT:{}]", project_id))
    }

    /// Apply all redactions to a text string
    pub fn redact_all(&self, text: &str) -> String {
        let mut result = text.to_string();
        result = self.redact_secrets(&result);
        result = self.redact_emails(&result);
        result = self.redact_query_params(&result);
        result
    }

    /// Redact an entire error report (in-place mutation of JSON value)
    pub fn redact_error_report(&self, report: &mut Value) {
        // Redact error message
        if let Some(error) = report.get_mut("error") {
            if let Some(message) = error.get_mut("message").and_then(|v| v.as_str()) {
                let redacted = self.redact_all(message);
                *error.get_mut("message").unwrap() = Value::String(redacted);
            }

            if let Some(stack) = error.get_mut("stack_trace").and_then(|v| v.as_str()) {
                let redacted = self.redact_all(stack);
                *error.get_mut("stack_trace").unwrap() = Value::String(redacted);
            }
        }

        // Redact breadcrumbs
        if let Some(breadcrumbs) = report.get_mut("breadcrumbs") {
            // Redact command errors
            if let Some(commands) = breadcrumbs
                .get_mut("tauri_commands")
                .and_then(|v| v.as_array_mut())
            {
                for cmd in commands {
                    if let Some(error_msg) = cmd.get_mut("error_message").and_then(|v| v.as_str()) {
                        let redacted = self.redact_all(error_msg);
                        *cmd.get_mut("error_message").unwrap() = Value::String(redacted);
                    }
                }
            }

            // Redact server event details
            if let Some(events) = breadcrumbs
                .get_mut("server_events")
                .and_then(|v| v.as_array_mut())
            {
                for evt in events {
                    if let Some(details) = evt.get_mut("details").and_then(|v| v.as_str()) {
                        let redacted = self.redact_all(details);
                        *evt.get_mut("details").unwrap() = Value::String(redacted);
                    }
                }
            }
        }

        // Redact HTTP activity
        if let Some(http) = report.get_mut("http_activity") {
            if let Some(requests) = http
                .get_mut("recent_requests")
                .and_then(|v| v.as_array_mut())
            {
                for req in requests {
                    if let Some(path) = req.get_mut("path").and_then(|v| v.as_str()) {
                        let redacted = self.redact_query_params(path);
                        *req.get_mut("path").unwrap() = Value::String(redacted);
                    }
                }
            }
        }

        // Redact logs
        if let Some(logs) = report.get_mut("logs") {
            if let Some(app_logs) = logs.get_mut("app_logs").and_then(|v| v.as_array_mut()) {
                for log in app_logs {
                    if let Some(message) = log.get_mut("message").and_then(|v| v.as_str()) {
                        let redacted = self.redact_all(message);
                        *log.get_mut("message").unwrap() = Value::String(redacted);
                    }
                }
            }

            if let Some(console_logs) = logs.get_mut("console_logs").and_then(|v| v.as_array_mut())
            {
                for i in 0..console_logs.len() {
                    if let Some(log) = console_logs[i].as_str() {
                        let redacted = self.redact_all(log);
                        console_logs[i] = Value::String(redacted);
                    }
                }
            }
        }

        // Redact project names (if not in developer mode)
        if !self.developer_mode {
            if let Some(state) = report.get_mut("state") {
                if let Some(projects) = state.get_mut("projects").and_then(|v| v.as_array_mut()) {
                    for proj in projects {
                        if proj.get("name").is_some() {
                            if let Some(id) = proj.get("id").and_then(|v| v.as_str()) {
                                let redacted_name = format!("[PROJECT:{}]", id);
                                *proj.get_mut("name").unwrap() = Value::String(redacted_name);
                            }
                        }
                    }
                }

                if let Some(active) = state.get_mut("active_project") {
                    if active.get("name").is_some() {
                        if let Some(id) = active.get("id").and_then(|v| v.as_str()) {
                            let redacted_name = format!("[PROJECT:{}]", id);
                            *active.get_mut("name").unwrap() = Value::String(redacted_name);
                        }
                    }
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_redact_authorization_header() {
        let redactor = PrivacyRedactor::new(false);
        let input = r#"{"Authorization": "Bearer secret123token456"}"#;
        let output = redactor.redact_headers(input);
        assert!(output.contains("[REDACTED]"));
        assert!(!output.contains("secret123"));
    }

    #[test]
    fn test_redact_api_key_header() {
        let redactor = PrivacyRedactor::new(false);
        let input = r#"{"X-API-Key": "sk_live_1234567890abcdef"}"#;
        let output = redactor.redact_headers(input);
        assert!(output.contains("[REDACTED]"));
        assert!(!output.contains("sk_live"));
    }

    #[test]
    fn test_redact_cookie_header() {
        let redactor = PrivacyRedactor::new(false);
        let input = r#"{"Cookie": "session=abc123; user=john"}"#;
        let output = redactor.redact_headers(input);
        assert!(output.contains("[REDACTED]"));
        assert!(!output.contains("session=abc123"));
    }

    #[test]
    fn test_redact_query_params() {
        let redactor = PrivacyRedactor::new(false);
        let input = "https://api.example.com/users?api_key=secret123&page=1&token=xyz789";
        let output = redactor.redact_query_params(input);
        assert!(output.contains("api_key=[REDACTED]"));
        assert!(output.contains("token=[REDACTED]"));
        assert!(output.contains("page=1"));
        assert!(!output.contains("secret123"));
        assert!(!output.contains("xyz789"));
    }

    #[test]
    fn test_redact_emails() {
        let redactor = PrivacyRedactor::new(false);
        let input = "User john@example.com reported an error";
        let output = redactor.redact_emails(input);
        assert!(output.contains("[EMAIL_REDACTED]"));
        assert!(!output.contains("john@example.com"));
    }

    #[test]
    fn test_developer_mode_preserves_emails() {
        let redactor = PrivacyRedactor::new(true);
        let input = "User john@example.com reported an error";
        let output = redactor.redact_emails(input);
        assert_eq!(input, output);
        assert!(output.contains("john@example.com"));
    }

    #[test]
    fn test_redact_stripe_keys() {
        let redactor = PrivacyRedactor::new(false);
        let input = "Using key sk_live_1234567890abcdef for payment";
        let output = redactor.redact_secrets(input);
        assert!(output.contains("[STRIPE_KEY_REDACTED]"));
        assert!(!output.contains("sk_live_1234567890abcdef"));
    }

    #[test]
    fn test_redact_bearer_tokens() {
        let redactor = PrivacyRedactor::new(false);
        let input = "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9";
        let output = redactor.redact_secrets(input);
        assert!(output.contains("Bearer [REDACTED]"));
        assert!(!output.contains("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"));
    }

    #[test]
    fn test_redact_hex_api_keys() {
        let redactor = PrivacyRedactor::new(false);
        let input = "API key: a1b2c3d4e5f67890a1b2c3d4e5f67890";
        let output = redactor.redact_secrets(input);
        assert!(output.contains("[API_KEY_REDACTED]"));
        assert!(!output.contains("a1b2c3d4e5f67890"));
    }

    #[test]
    fn test_redact_password_patterns() {
        let redactor = PrivacyRedactor::new(false);
        let input = r#"{"password": "mysecretpass123"}"#;
        let output = redactor.redact_secrets(input);
        assert!(output.contains("[REDACTED]"));
        assert!(!output.contains("mysecretpass123"));
    }

    #[test]
    fn test_redact_project_names() {
        let redactor = PrivacyRedactor::new(false);
        let input = "Error in project My Secret Project";
        let output = redactor.redact_project_name(input, "My Secret Project", "proj-123");
        assert!(output.contains("[PROJECT:proj-123]"));
        assert!(!output.contains("My Secret Project"));
    }

    #[test]
    fn test_developer_mode_preserves_project_names() {
        let redactor = PrivacyRedactor::new(true);
        let input = "Error in project My Secret Project";
        let output = redactor.redact_project_name(input, "My Secret Project", "proj-123");
        assert_eq!(input, output);
        assert!(output.contains("My Secret Project"));
    }

    #[test]
    fn test_redact_all() {
        let redactor = PrivacyRedactor::new(false);
        let input = "User john@example.com with key sk_live_abc123 accessed /api?token=secret";
        let output = redactor.redact_all(input);
        assert!(output.contains("[EMAIL_REDACTED]"));
        assert!(output.contains("[STRIPE_KEY_REDACTED]"));
        assert!(output.contains("token=[REDACTED]"));
        assert!(!output.contains("john@example.com"));
        assert!(!output.contains("sk_live_abc123"));
        assert!(!output.contains("token=secret"));
    }

    #[test]
    fn test_redact_error_report_json() {
        let redactor = PrivacyRedactor::new(false);
        let mut report_json = serde_json::json!({
            "error": {
                "message": "Database error: password=secret123",
                "stack_trace": "at auth.rs:42 with token abc123def456"
            },
            "breadcrumbs": {
                "tauri_commands": [
                    {
                        "command": "login",
                        "error_message": "Auth failed for user@example.com"
                    }
                ]
            },
            "http_activity": {
                "recent_requests": [
                    {
                        "path": "/api/users?api_key=secret789"
                    }
                ]
            },
            "logs": {
                "app_logs": [
                    {
                        "message": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 token received"
                    }
                ]
            }
        });

        redactor.redact_error_report(&mut report_json);

        let report_str = serde_json::to_string(&report_json).unwrap();
        assert!(report_str.contains("[REDACTED]"));
        assert!(report_str.contains("[EMAIL_REDACTED]"));
        assert!(!report_str.contains("secret123"));
        assert!(!report_str.contains("user@example.com"));
        assert!(!report_str.contains("api_key=secret789"));
        assert!(!report_str.contains("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"));
    }
}
