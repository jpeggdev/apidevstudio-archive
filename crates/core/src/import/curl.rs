//! cURL command parser for importing API requests as mock endpoints.
//!
//! Parses cURL commands copied from browser DevTools, API docs, or other sources
//! and extracts HTTP request components (method, URL, headers, body).

use serde::{Deserialize, Serialize};
use url::Url;

/// Parsed cURL command with all extracted components.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedCurl {
    /// HTTP method (GET, POST, PUT, DELETE, etc.)
    pub method: String,
    /// Full URL
    pub url: String,
    /// URL path (e.g., /api/users)
    pub path: String,
    /// Host (e.g., api.example.com)
    pub host: String,
    /// Request headers as key-value pairs
    pub headers: Vec<(String, String)>,
    /// Request body (if any)
    pub body: Option<String>,
    /// Query parameters extracted from URL
    pub query_params: Vec<(String, String)>,
    /// Authentication info (if detected)
    pub auth: Option<CurlAuth>,
    /// Warnings for non-critical issues (e.g., unknown flags)
    #[serde(default)]
    pub warnings: Vec<String>,
}

/// Authentication information extracted from cURL.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum CurlAuth {
    /// Basic authentication (-u user:pass)
    Basic { username: String, password: String },
    /// Bearer token (detected from Authorization header)
    Bearer { token: String },
}

/// Error type for cURL parsing failures.
#[derive(Debug, Clone)]
pub enum CurlParseError {
    /// Input is empty or whitespace only
    EmptyInput,
    /// Input doesn't start with "curl"
    NoCurlCommand,
    /// No URL found in command
    NoUrl,
    /// URL is malformed
    InvalidUrl(String),
    /// General syntax error
    InvalidSyntax(String),
}

impl std::fmt::Display for CurlParseError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            CurlParseError::EmptyInput => write!(f, "Empty input"),
            CurlParseError::NoCurlCommand => {
                write!(f, "Input must start with 'curl'")
            }
            CurlParseError::NoUrl => write!(f, "No URL found in cURL command"),
            CurlParseError::InvalidUrl(msg) => write!(f, "Invalid URL: {}", msg),
            CurlParseError::InvalidSyntax(msg) => write!(f, "Syntax error: {}", msg),
        }
    }
}

impl std::error::Error for CurlParseError {}

/// Parse a cURL command string into its components.
///
/// # Arguments
/// * `input` - The cURL command string (can be multiline with backslash continuations)
///
/// # Returns
/// * `Ok(ParsedCurl)` - Successfully parsed command
/// * `Err(CurlParseError)` - Parsing failed
///
/// # Examples
/// ```
/// use apidevstudio_core::import::parse_curl;
///
/// let result = parse_curl("curl https://api.example.com/users").unwrap();
/// assert_eq!(result.method, "GET");
/// assert_eq!(result.path, "/users");
/// ```
pub fn parse_curl(input: &str) -> Result<ParsedCurl, CurlParseError> {
    // Normalize input: handle line continuations and trim
    let normalized = normalize_input(input)?;

    // Tokenize the command
    let tokens = tokenize(&normalized)?;

    // Validate it starts with "curl"
    if tokens.is_empty() {
        return Err(CurlParseError::EmptyInput);
    }

    if tokens[0].to_lowercase() != "curl" {
        return Err(CurlParseError::NoCurlCommand);
    }

    // Parse tokens into components
    parse_tokens(&tokens[1..])
}

/// Normalize input by handling line continuations and trimming.
fn normalize_input(input: &str) -> Result<String, CurlParseError> {
    let trimmed = input.trim();

    if trimmed.is_empty() {
        return Err(CurlParseError::EmptyInput);
    }

    // Replace backslash + newline (line continuation) with space
    // Handle both Unix (\n) and Windows (\r\n) line endings
    let normalized = trimmed
        .replace("\\\r\n", " ")
        .replace("\\\n", " ")
        .replace('\r', "")
        .replace('\n', " ");

    // Collapse multiple spaces
    let mut result = String::with_capacity(normalized.len());
    let mut last_was_space = false;

    for ch in normalized.chars() {
        if ch == ' ' || ch == '\t' {
            if !last_was_space {
                result.push(' ');
                last_was_space = true;
            }
        } else {
            result.push(ch);
            last_was_space = false;
        }
    }

    Ok(result.trim().to_string())
}

/// Tokenize the command, handling quoted strings.
fn tokenize(input: &str) -> Result<Vec<String>, CurlParseError> {
    let mut tokens = Vec::new();
    let mut current = String::new();
    let mut chars = input.chars().peekable();
    let mut in_single_quote = false;
    let mut in_double_quote = false;

    while let Some(ch) = chars.next() {
        match ch {
            // Single quote - no escape processing inside
            '\'' if !in_double_quote => {
                in_single_quote = !in_single_quote;
            }
            // Double quote - escape processing inside
            '"' if !in_single_quote => {
                in_double_quote = !in_double_quote;
            }
            // Backslash escape (only in double quotes or outside quotes)
            '\\' if !in_single_quote => {
                if let Some(&next) = chars.peek() {
                    // Handle common escapes
                    match next {
                        '"' | '\\' | '\'' | 'n' | 't' | 'r' => {
                            chars.next();
                            match next {
                                'n' => current.push('\n'),
                                't' => current.push('\t'),
                                'r' => current.push('\r'),
                                _ => current.push(next),
                            }
                        }
                        _ => current.push(ch),
                    }
                } else {
                    current.push(ch);
                }
            }
            // Whitespace - token separator (unless quoted)
            ' ' | '\t' if !in_single_quote && !in_double_quote => {
                if !current.is_empty() {
                    tokens.push(current.clone());
                    current.clear();
                }
            }
            // Regular character
            _ => {
                current.push(ch);
            }
        }
    }

    // Check for unclosed quotes
    if in_single_quote {
        return Err(CurlParseError::InvalidSyntax(
            "Unclosed single quote".to_string(),
        ));
    }
    if in_double_quote {
        return Err(CurlParseError::InvalidSyntax(
            "Unclosed double quote".to_string(),
        ));
    }

    // Don't forget the last token
    if !current.is_empty() {
        tokens.push(current);
    }

    Ok(tokens)
}

/// Parse tokens after "curl" into ParsedCurl.
fn parse_tokens(tokens: &[String]) -> Result<ParsedCurl, CurlParseError> {
    let mut method: Option<String> = None;
    let mut url: Option<String> = None;
    let mut headers: Vec<(String, String)> = Vec::new();
    let mut body: Option<String> = None;
    let mut auth: Option<CurlAuth> = None;
    let mut warnings: Vec<String> = Vec::new();
    let mut has_data = false;
    let mut force_get = false;

    let mut i = 0;
    while i < tokens.len() {
        let token = &tokens[i];

        // Check if it's a flag
        if token.starts_with('-') {
            match token.as_str() {
                // Method flags
                "-X" | "--request" => {
                    i += 1;
                    if i < tokens.len() {
                        method = Some(tokens[i].to_uppercase());
                    }
                }

                // Header flags
                "-H" | "--header" => {
                    i += 1;
                    if i < tokens.len() {
                        if let Some((key, value)) = parse_header(&tokens[i]) {
                            headers.push((key, value));
                        }
                    }
                }

                // Data flags
                "-d" | "--data" | "--data-raw" | "--data-binary" | "--data-ascii" => {
                    i += 1;
                    if i < tokens.len() {
                        has_data = true;
                        if let Some(existing) = &body {
                            // Multiple -d flags: concatenate with &
                            body = Some(format!("{}&{}", existing, tokens[i]));
                        } else {
                            body = Some(tokens[i].clone());
                        }
                    }
                }

                // JSON shorthand (curl 7.82+)
                "--json" => {
                    i += 1;
                    if i < tokens.len() {
                        has_data = true;
                        body = Some(tokens[i].clone());
                        // Add Content-Type if not present
                        if !headers
                            .iter()
                            .any(|(k, _)| k.to_lowercase() == "content-type")
                        {
                            headers
                                .push(("Content-Type".to_string(), "application/json".to_string()));
                        }
                        // Add Accept if not present
                        if !headers.iter().any(|(k, _)| k.to_lowercase() == "accept") {
                            headers.push(("Accept".to_string(), "application/json".to_string()));
                        }
                    }
                }

                // Basic auth
                "-u" | "--user" => {
                    i += 1;
                    if i < tokens.len() {
                        let creds = &tokens[i];
                        if let Some(idx) = creds.find(':') {
                            let username = creds[..idx].to_string();
                            let password = creds[idx + 1..].to_string();
                            auth = Some(CurlAuth::Basic { username, password });
                        } else {
                            auth = Some(CurlAuth::Basic {
                                username: creds.clone(),
                                password: String::new(),
                            });
                        }
                    }
                }

                // User-Agent
                "-A" | "--user-agent" => {
                    i += 1;
                    if i < tokens.len() {
                        headers.push(("User-Agent".to_string(), tokens[i].clone()));
                    }
                }

                // Cookie
                "-b" | "--cookie" => {
                    i += 1;
                    if i < tokens.len() {
                        headers.push(("Cookie".to_string(), tokens[i].clone()));
                    }
                }

                // HEAD request
                "-I" | "--head" => {
                    method = Some("HEAD".to_string());
                }

                // Force GET (even with data)
                "-G" | "--get" => {
                    force_get = true;
                }

                // Compressed (Accept-Encoding)
                "--compressed" => {
                    if !headers
                        .iter()
                        .any(|(k, _)| k.to_lowercase() == "accept-encoding")
                    {
                        headers.push((
                            "Accept-Encoding".to_string(),
                            "gzip, deflate, br".to_string(),
                        ));
                    }
                }

                // Form data
                "-F" | "--form" => {
                    i += 1;
                    if i < tokens.len() {
                        has_data = true;
                        // Set Content-Type for multipart (simplified)
                        if !headers
                            .iter()
                            .any(|(k, _)| k.to_lowercase() == "content-type")
                        {
                            headers.push((
                                "Content-Type".to_string(),
                                "multipart/form-data".to_string(),
                            ));
                        }
                        // Append form field to body
                        if let Some(existing) = &body {
                            body = Some(format!("{}&{}", existing, tokens[i]));
                        } else {
                            body = Some(tokens[i].clone());
                        }
                    }
                }

                // Referer
                "-e" | "--referer" => {
                    i += 1;
                    if i < tokens.len() {
                        headers.push(("Referer".to_string(), tokens[i].clone()));
                    }
                }

                // Flags that take no argument (just skip)
                "-L" | "--location" | "-k" | "--insecure" | "-s" | "--silent" | "-S"
                | "--show-error" | "-v" | "--verbose" | "-i" | "--include" | "-f" | "--fail"
                | "-O" | "--remote-name" | "-#" | "--progress-bar" | "-N" | "--no-buffer"
                | "--create-dirs" => {
                    // Skip, no argument
                }

                // Flags that take an argument we don't care about (skip both)
                "-o" | "--output" | "--connect-timeout" | "-m" | "--max-time" | "--retry"
                | "--retry-delay" | "--retry-max-time" | "-w" | "--write-out" => {
                    i += 1; // Skip the argument too
                }

                // Unknown flag - warn but continue
                _ => {
                    if token.starts_with("--") || token.starts_with('-') {
                        warnings.push(format!("Unknown flag ignored: {}", token));
                        // Check if it might have an argument (peek next token)
                        if i + 1 < tokens.len() && !tokens[i + 1].starts_with('-') {
                            // Could be an argument, but we can't know for sure
                            // Just warn and continue
                        }
                    }
                }
            }
        } else {
            // Not a flag - should be the URL
            if url.is_none() {
                url = Some(token.clone());
            } else {
                warnings.push(format!("Extra argument ignored: {}", token));
            }
        }

        i += 1;
    }

    // Validate URL
    let url_str = url.ok_or(CurlParseError::NoUrl)?;

    // Add protocol if missing
    let url_with_protocol = if url_str.starts_with("http://") || url_str.starts_with("https://") {
        url_str
    } else {
        format!("https://{}", url_str)
    };

    // Parse URL
    let parsed_url =
        Url::parse(&url_with_protocol).map_err(|e| CurlParseError::InvalidUrl(e.to_string()))?;

    let host = parsed_url
        .host_str()
        .ok_or_else(|| CurlParseError::InvalidUrl("No host in URL".to_string()))?
        .to_string();

    let path = if parsed_url.path().is_empty() {
        "/".to_string()
    } else {
        parsed_url.path().to_string()
    };

    // Extract query params
    let query_params: Vec<(String, String)> = parsed_url
        .query_pairs()
        .map(|(k, v)| (k.to_string(), v.to_string()))
        .collect();

    // Determine method
    let final_method = if force_get {
        "GET".to_string()
    } else if let Some(m) = method {
        m
    } else if has_data {
        "POST".to_string()
    } else {
        "GET".to_string()
    };

    // Check for Bearer token in headers
    if auth.is_none() {
        for (key, value) in &headers {
            if key.to_lowercase() == "authorization" && value.to_lowercase().starts_with("bearer ")
            {
                let token = value[7..].trim().to_string();
                auth = Some(CurlAuth::Bearer { token });
                break;
            }
        }
    }

    Ok(ParsedCurl {
        method: final_method,
        url: url_with_protocol,
        path,
        host,
        headers,
        body,
        query_params,
        auth,
        warnings,
    })
}

/// Parse a header string like "Content-Type: application/json".
fn parse_header(header: &str) -> Option<(String, String)> {
    // Find first colon
    let idx = header.find(':')?;
    let key = header[..idx].trim().to_string();
    let value = header[idx + 1..].trim().to_string();

    if key.is_empty() {
        return None;
    }

    Some((key, value))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_simple_get() {
        let input = "curl https://api.example.com/users";
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "GET");
        assert_eq!(result.path, "/users");
        assert_eq!(result.host, "api.example.com");
        assert!(result.body.is_none());
    }

    #[test]
    fn test_url_without_protocol() {
        let input = "curl api.example.com/users";
        let result = parse_curl(input).unwrap();
        assert_eq!(result.host, "api.example.com");
        assert_eq!(result.url, "https://api.example.com/users");
    }

    #[test]
    fn test_post_with_data() {
        let input = r#"curl -X POST https://api.example.com/users -d '{"name":"John"}'"#;
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "POST");
        assert_eq!(result.body, Some(r#"{"name":"John"}"#.to_string()));
    }

    #[test]
    fn test_inferred_post_with_data() {
        let input = r#"curl https://api.example.com/users -d '{"name":"John"}'"#;
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "POST");
    }

    #[test]
    fn test_explicit_method() {
        let input = "curl -X PUT https://api.example.com/users/1";
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "PUT");
    }

    #[test]
    fn test_multiple_headers() {
        let input = r#"curl -H "Authorization: Bearer token123" -H "Content-Type: application/json" https://api.example.com"#;
        let result = parse_curl(input).unwrap();
        assert_eq!(result.headers.len(), 2);

        let auth_header = result
            .headers
            .iter()
            .find(|(k, _)| k == "Authorization")
            .unwrap();
        assert_eq!(auth_header.1, "Bearer token123");

        let ct_header = result
            .headers
            .iter()
            .find(|(k, _)| k == "Content-Type")
            .unwrap();
        assert_eq!(ct_header.1, "application/json");
    }

    #[test]
    fn test_basic_auth() {
        let input = "curl -u user:pass123 https://api.example.com";
        let result = parse_curl(input).unwrap();
        match result.auth {
            Some(CurlAuth::Basic { username, password }) => {
                assert_eq!(username, "user");
                assert_eq!(password, "pass123");
            }
            _ => panic!("Expected Basic auth"),
        }
    }

    #[test]
    fn test_bearer_token_detection() {
        let input = r#"curl -H "Authorization: Bearer mytoken123" https://api.example.com"#;
        let result = parse_curl(input).unwrap();
        match result.auth {
            Some(CurlAuth::Bearer { token }) => {
                assert_eq!(token, "mytoken123");
            }
            _ => panic!("Expected Bearer auth"),
        }
    }

    #[test]
    fn test_multiline() {
        let input = r#"curl -X POST \
            -H "Content-Type: application/json" \
            -d '{"name":"John"}' \
            https://api.example.com/users"#;
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "POST");
        assert_eq!(result.path, "/users");
        assert_eq!(result.body, Some(r#"{"name":"John"}"#.to_string()));
    }

    #[test]
    fn test_single_quotes() {
        let input = "curl -d '{\"key\": \"value\"}' https://api.example.com";
        let result = parse_curl(input).unwrap();
        assert_eq!(result.body, Some("{\"key\": \"value\"}".to_string()));
    }

    #[test]
    fn test_double_quotes() {
        let input = r#"curl -d "{\"key\": \"value\"}" https://api.example.com"#;
        let result = parse_curl(input).unwrap();
        assert_eq!(result.body, Some("{\"key\": \"value\"}".to_string()));
    }

    #[test]
    fn test_query_params() {
        let input = "curl 'https://api.example.com/search?q=hello&limit=10'";
        let result = parse_curl(input).unwrap();
        assert_eq!(result.path, "/search");
        assert_eq!(result.query_params.len(), 2);
        assert!(result
            .query_params
            .contains(&("q".to_string(), "hello".to_string())));
        assert!(result
            .query_params
            .contains(&("limit".to_string(), "10".to_string())));
    }

    #[test]
    fn test_head_request() {
        let input = "curl -I https://api.example.com";
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "HEAD");
    }

    #[test]
    fn test_force_get_with_data() {
        let input = "curl -G -d 'q=test' https://api.example.com/search";
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "GET");
        assert_eq!(result.body, Some("q=test".to_string()));
    }

    #[test]
    fn test_json_flag() {
        let input = r#"curl --json '{"name":"John"}' https://api.example.com/users"#;
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "POST");
        assert!(result
            .headers
            .iter()
            .any(|(k, v)| k == "Content-Type" && v == "application/json"));
    }

    #[test]
    fn test_compressed() {
        let input = "curl --compressed https://api.example.com";
        let result = parse_curl(input).unwrap();
        assert!(result.headers.iter().any(|(k, _)| k == "Accept-Encoding"));
    }

    #[test]
    fn test_user_agent() {
        let input = r#"curl -A "MyApp/1.0" https://api.example.com"#;
        let result = parse_curl(input).unwrap();
        assert!(result
            .headers
            .iter()
            .any(|(k, v)| k == "User-Agent" && v == "MyApp/1.0"));
    }

    #[test]
    fn test_cookie() {
        let input = r#"curl -b "session=abc123" https://api.example.com"#;
        let result = parse_curl(input).unwrap();
        assert!(result
            .headers
            .iter()
            .any(|(k, v)| k == "Cookie" && v == "session=abc123"));
    }

    #[test]
    fn test_multiple_data_flags() {
        let input = "curl -d 'a=1' -d 'b=2' https://api.example.com";
        let result = parse_curl(input).unwrap();
        assert_eq!(result.body, Some("a=1&b=2".to_string()));
    }

    #[test]
    fn test_error_empty() {
        let result = parse_curl("");
        assert!(matches!(result, Err(CurlParseError::EmptyInput)));
    }

    #[test]
    fn test_error_whitespace_only() {
        let result = parse_curl("   \n\t  ");
        assert!(matches!(result, Err(CurlParseError::EmptyInput)));
    }

    #[test]
    fn test_error_no_curl() {
        let result = parse_curl("wget https://example.com");
        assert!(matches!(result, Err(CurlParseError::NoCurlCommand)));
    }

    #[test]
    fn test_error_no_url() {
        let result = parse_curl("curl -X POST -d 'data'");
        assert!(matches!(result, Err(CurlParseError::NoUrl)));
    }

    #[test]
    fn test_unknown_flag_warning() {
        let input = "curl --unknown-flag https://api.example.com";
        let result = parse_curl(input).unwrap();
        assert!(!result.warnings.is_empty());
        assert!(result.warnings[0].contains("--unknown-flag"));
    }

    #[test]
    fn test_case_insensitive_curl() {
        let input = "CURL https://api.example.com";
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "GET");
    }

    #[test]
    fn test_form_data() {
        let input = r#"curl -F "file=@photo.jpg" -F "name=test" https://api.example.com/upload"#;
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "POST");
        assert!(result
            .headers
            .iter()
            .any(|(k, v)| k == "Content-Type" && v == "multipart/form-data"));
    }

    #[test]
    fn test_real_world_chrome_devtools() {
        // Example from Chrome DevTools "Copy as cURL"
        let input = r#"curl 'https://api.github.com/users/octocat' \
          -H 'accept: application/vnd.github.v3+json' \
          -H 'user-agent: Mozilla/5.0' \
          --compressed"#;
        let result = parse_curl(input).unwrap();
        assert_eq!(result.method, "GET");
        assert_eq!(result.host, "api.github.com");
        assert_eq!(result.path, "/users/octocat");
    }

    #[test]
    fn test_empty_path() {
        let input = "curl https://api.example.com";
        let result = parse_curl(input).unwrap();
        assert_eq!(result.path, "/");
    }
}
