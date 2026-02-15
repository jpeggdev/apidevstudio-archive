//! Contract Validation Engine
//!
//! Validates API request/response pairs against OpenAPI specifications.
//! Checks response status codes, body schemas (types, required fields, patterns),
//! and content-type headers.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;

use crate::import::{ParsedMethod, ParsedResponse, ParsedSpec};

/// Result of validating a single request/response against a contract
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValidationResult {
    pub request_id: String,
    pub endpoint_path: String,
    pub method: String,
    pub status: ValidationStatus,
    pub checks: Vec<ValidationCheck>,
    pub timestamp: String,
}

/// Overall validation status
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ValidationStatus {
    Pass,
    Fail,
    Warn,
    Skipped,
}

/// A single validation check result
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValidationCheck {
    pub check_type: CheckType,
    pub field_path: String,
    pub status: ValidationStatus,
    pub message: String,
    pub expected: Option<String>,
    pub actual: Option<String>,
}

/// Type of validation check performed
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum CheckType {
    StatusCode,
    ContentType,
    RequiredField,
    FieldType,
    StringPattern,
    EnumValue,
    ArrayItems,
    ObjectSchema,
}

/// Summary of contract validation for a project
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContractSummary {
    pub project_id: String,
    pub total_checked: usize,
    pub passed: usize,
    pub failed: usize,
    pub warnings: usize,
    pub skipped: usize,
    pub results: Vec<ValidationResult>,
}

/// Input data for validating a request against a contract
#[derive(Debug, Clone)]
pub struct RequestData {
    pub id: String,
    pub method: String,
    pub path: String,
    pub status_code: u16,
    pub response_headers: HashMap<String, String>,
    pub response_body: Option<String>,
    pub timestamp: String,
}

/// Validates a request/response pair against an OpenAPI spec.
pub fn validate_request(spec: &ParsedSpec, request: &RequestData) -> ValidationResult {
    let mut checks = Vec::new();

    // Find matching path and method in the spec
    let matched = find_matching_operation(spec, &request.path, &request.method);

    let (path_str, operation): (&str, &ParsedMethod) = match matched {
        Some(m) => m,
        None => {
            // No matching operation in spec - skip validation
            return ValidationResult {
                request_id: request.id.clone(),
                endpoint_path: request.path.clone(),
                method: request.method.clone(),
                status: ValidationStatus::Skipped,
                checks: vec![ValidationCheck {
                    check_type: CheckType::StatusCode,
                    field_path: String::new(),
                    status: ValidationStatus::Skipped,
                    message: format!(
                        "No matching operation found in spec for {} {}",
                        request.method, request.path
                    ),
                    expected: None,
                    actual: None,
                }],
                timestamp: request.timestamp.clone(),
            };
        }
    };

    // 1. Validate status code
    validate_status_code(&operation.responses, request.status_code, &mut checks);

    // 2. Validate content-type header
    let matching_response = operation
        .responses
        .iter()
        .find(|r| r.status_code == request.status_code);

    if let Some(spec_response) = matching_response {
        validate_content_type(spec_response, &request.response_headers, &mut checks);

        // 3. Validate response body schema
        if let Some(ref body) = request.response_body {
            if let Some(ref schema) = spec_response.schema {
                validate_body_schema(schema, body, &mut checks);
            }
        }
    }

    // Determine overall status
    let status = determine_overall_status(&checks);

    ValidationResult {
        request_id: request.id.clone(),
        endpoint_path: path_str.to_string(),
        method: request.method.clone(),
        status,
        checks,
        timestamp: request.timestamp.clone(),
    }
}

/// Find the matching operation in the spec for a given path and method.
/// Handles path parameters like /users/{id} matching /users/123.
fn find_matching_operation<'a>(
    spec: &'a ParsedSpec,
    request_path: &str,
    request_method: &str,
) -> Option<(&'a str, &'a ParsedMethod)> {
    let request_method_upper = request_method.to_uppercase();

    // Try exact match first
    for parsed_path in &spec.paths {
        if parsed_path.path == request_path {
            for method in &parsed_path.methods {
                if method.method.to_uppercase() == request_method_upper {
                    return Some((&parsed_path.path, method));
                }
            }
        }
    }

    // Try pattern matching with path parameters
    for parsed_path in &spec.paths {
        if path_matches(&parsed_path.path, request_path) {
            for method in &parsed_path.methods {
                if method.method.to_uppercase() == request_method_upper {
                    return Some((&parsed_path.path, method));
                }
            }
        }
    }

    None
}

/// Check if a spec path pattern matches a request path.
/// Handles OpenAPI path parameters like {id}, {userId}.
fn path_matches(spec_path: &str, request_path: &str) -> bool {
    let spec_segments: Vec<&str> = spec_path.split('/').collect();
    let request_segments: Vec<&str> = request_path.split('/').collect();

    if spec_segments.len() != request_segments.len() {
        return false;
    }

    spec_segments
        .iter()
        .zip(request_segments.iter())
        .all(|(spec_seg, req_seg)| {
            // Path parameter: {paramName}
            if spec_seg.starts_with('{') && spec_seg.ends_with('}') {
                return !req_seg.is_empty();
            }
            spec_seg == req_seg
        })
}

/// Validate that the response status code is defined in the spec.
fn validate_status_code(
    spec_responses: &[ParsedResponse],
    actual_status: u16,
    checks: &mut Vec<ValidationCheck>,
) {
    let status_codes: Vec<u16> = spec_responses.iter().map(|r| r.status_code).collect();

    if status_codes.contains(&actual_status) {
        checks.push(ValidationCheck {
            check_type: CheckType::StatusCode,
            field_path: String::new(),
            status: ValidationStatus::Pass,
            message: format!("Status code {} is defined in the contract", actual_status),
            expected: Some(format!("{:?}", status_codes)),
            actual: Some(actual_status.to_string()),
        });
    } else if status_codes.is_empty() {
        checks.push(ValidationCheck {
            check_type: CheckType::StatusCode,
            field_path: String::new(),
            status: ValidationStatus::Warn,
            message: "No response status codes defined in contract".to_string(),
            expected: None,
            actual: Some(actual_status.to_string()),
        });
    } else {
        checks.push(ValidationCheck {
            check_type: CheckType::StatusCode,
            field_path: String::new(),
            status: ValidationStatus::Fail,
            message: format!(
                "Status code {} is not defined in the contract (expected one of: {:?})",
                actual_status, status_codes
            ),
            expected: Some(format!("{:?}", status_codes)),
            actual: Some(actual_status.to_string()),
        });
    }
}

/// Validate content-type header matches the spec.
fn validate_content_type(
    spec_response: &ParsedResponse,
    response_headers: &HashMap<String, String>,
    checks: &mut Vec<ValidationCheck>,
) {
    let expected_content_type: &String = match &spec_response.content_type {
        Some(ct) => ct,
        None => return, // No content type specified in spec, nothing to check
    };

    // Look for content-type header (case-insensitive)
    let actual_content_type = response_headers
        .iter()
        .find(|(k, _)| k.to_lowercase() == "content-type")
        .map(|(_, v)| v.as_str());

    match actual_content_type {
        Some(actual) => {
            // Compare base media type (ignore parameters like charset)
            let actual_base = actual.split(';').next().unwrap_or(actual).trim();
            let expected_base = expected_content_type
                .split(';')
                .next()
                .unwrap_or(expected_content_type)
                .trim();

            if actual_base.eq_ignore_ascii_case(expected_base) {
                checks.push(ValidationCheck {
                    check_type: CheckType::ContentType,
                    field_path: String::new(),
                    status: ValidationStatus::Pass,
                    message: format!("Content-Type matches: {}", actual_base),
                    expected: Some(expected_content_type.clone()),
                    actual: Some(actual.to_string()),
                });
            } else {
                checks.push(ValidationCheck {
                    check_type: CheckType::ContentType,
                    field_path: String::new(),
                    status: ValidationStatus::Fail,
                    message: format!(
                        "Content-Type mismatch: expected '{}', got '{}'",
                        expected_base, actual_base
                    ),
                    expected: Some(expected_content_type.clone()),
                    actual: Some(actual.to_string()),
                });
            }
        }
        None => {
            checks.push(ValidationCheck {
                check_type: CheckType::ContentType,
                field_path: String::new(),
                status: ValidationStatus::Warn,
                message: "Response is missing Content-Type header".to_string(),
                expected: Some(expected_content_type.clone()),
                actual: None,
            });
        }
    }
}

/// Validate a response body against a JSON schema from the OpenAPI spec.
fn validate_body_schema(schema: &Value, body: &str, checks: &mut Vec<ValidationCheck>) {
    // Parse body as JSON
    let body_value: Value = match serde_json::from_str(body) {
        Ok(v) => v,
        Err(_) => {
            checks.push(ValidationCheck {
                check_type: CheckType::ObjectSchema,
                field_path: "$".to_string(),
                status: ValidationStatus::Fail,
                message: "Response body is not valid JSON".to_string(),
                expected: Some("Valid JSON".to_string()),
                actual: Some(truncate_str(body, 100)),
            });
            return;
        }
    };

    validate_value_against_schema(schema, &body_value, "$", checks);
}

/// Recursively validate a JSON value against an OpenAPI schema.
fn validate_value_against_schema(
    schema: &Value,
    value: &Value,
    path: &str,
    checks: &mut Vec<ValidationCheck>,
) {
    let schema_obj = match schema.as_object() {
        Some(obj) => obj,
        None => return,
    };

    // Check type
    if let Some(schema_type) = schema_obj.get("type").and_then(|t| t.as_str()) {
        validate_type(schema_type, value, path, checks);

        match schema_type {
            "object" => {
                validate_object_schema(schema, value, path, checks);
            }
            "array" => {
                validate_array_schema(schema, value, path, checks);
            }
            "string" => {
                validate_string_schema(schema, value, path, checks);
            }
            _ => {}
        }
    }

    // Check enum values
    if let Some(enum_values) = schema_obj.get("enum").and_then(|e| e.as_array()) {
        validate_enum(enum_values, value, path, checks);
    }
}

/// Validate that a value matches the expected JSON schema type.
fn validate_type(
    expected_type: &str,
    value: &Value,
    path: &str,
    checks: &mut Vec<ValidationCheck>,
) {
    let actual_type = json_type_name(value);
    let type_matches = match expected_type {
        "object" => value.is_object(),
        "array" => value.is_array(),
        "string" => value.is_string(),
        "number" => value.is_number(),
        "integer" => value.is_i64() || value.is_u64(),
        "boolean" => value.is_boolean(),
        "null" => value.is_null(),
        _ => true, // Unknown type, don't fail
    };

    if type_matches {
        checks.push(ValidationCheck {
            check_type: CheckType::FieldType,
            field_path: path.to_string(),
            status: ValidationStatus::Pass,
            message: format!("Type matches: {}", expected_type),
            expected: Some(expected_type.to_string()),
            actual: Some(actual_type.to_string()),
        });
    } else {
        checks.push(ValidationCheck {
            check_type: CheckType::FieldType,
            field_path: path.to_string(),
            status: ValidationStatus::Fail,
            message: format!(
                "Type mismatch at '{}': expected '{}', got '{}'",
                path, expected_type, actual_type
            ),
            expected: Some(expected_type.to_string()),
            actual: Some(actual_type.to_string()),
        });
    }
}

/// Validate object schema: required fields and property schemas.
fn validate_object_schema(
    schema: &Value,
    value: &Value,
    path: &str,
    checks: &mut Vec<ValidationCheck>,
) {
    let obj = match value.as_object() {
        Some(o) => o,
        None => return, // Type mismatch already reported
    };

    let schema_obj = match schema.as_object() {
        Some(o) => o,
        None => return,
    };

    // Check required fields
    if let Some(required) = schema_obj.get("required").and_then(|r| r.as_array()) {
        for req_field in required {
            if let Some(field_name) = req_field.as_str() {
                let field_path = format!("{}.{}", path, field_name);
                if obj.contains_key(field_name) {
                    checks.push(ValidationCheck {
                        check_type: CheckType::RequiredField,
                        field_path,
                        status: ValidationStatus::Pass,
                        message: format!("Required field '{}' is present", field_name),
                        expected: Some(field_name.to_string()),
                        actual: Some(field_name.to_string()),
                    });
                } else {
                    checks.push(ValidationCheck {
                        check_type: CheckType::RequiredField,
                        field_path,
                        status: ValidationStatus::Fail,
                        message: format!("Missing required field '{}'", field_name),
                        expected: Some(field_name.to_string()),
                        actual: None,
                    });
                }
            }
        }
    }

    // Validate property schemas
    if let Some(properties) = schema_obj.get("properties").and_then(|p| p.as_object()) {
        for (prop_name, prop_schema) in properties {
            if let Some(prop_value) = obj.get(prop_name) {
                let prop_path = format!("{}.{}", path, prop_name);
                validate_value_against_schema(prop_schema, prop_value, &prop_path, checks);
            }
        }
    }
}

/// Validate array schema: item schemas.
fn validate_array_schema(
    schema: &Value,
    value: &Value,
    path: &str,
    checks: &mut Vec<ValidationCheck>,
) {
    let arr = match value.as_array() {
        Some(a) => a,
        None => return,
    };

    let schema_obj = match schema.as_object() {
        Some(o) => o,
        None => return,
    };

    // Validate items schema
    if let Some(items_schema) = schema_obj.get("items") {
        // Only validate first few items to avoid excessive output
        let max_items_to_check = 3.min(arr.len());
        for (i, item) in arr.iter().take(max_items_to_check).enumerate() {
            let item_path = format!("{}[{}]", path, i);
            validate_value_against_schema(items_schema, item, &item_path, checks);
        }

        if arr.len() > max_items_to_check {
            checks.push(ValidationCheck {
                check_type: CheckType::ArrayItems,
                field_path: path.to_string(),
                status: ValidationStatus::Pass,
                message: format!(
                    "Validated {} of {} array items (remaining assumed valid)",
                    max_items_to_check,
                    arr.len()
                ),
                expected: None,
                actual: Some(format!("{} items", arr.len())),
            });
        }
    }
}

/// Validate string schema: pattern matching.
fn validate_string_schema(
    schema: &Value,
    value: &Value,
    path: &str,
    checks: &mut Vec<ValidationCheck>,
) {
    let string_val = match value.as_str() {
        Some(s) => s,
        None => return,
    };

    let schema_obj = match schema.as_object() {
        Some(o) => o,
        None => return,
    };

    // Check pattern
    if let Some(pattern) = schema_obj.get("pattern").and_then(|p| p.as_str()) {
        match regex::Regex::new(pattern) {
            Ok(re) => {
                if re.is_match(string_val) {
                    checks.push(ValidationCheck {
                        check_type: CheckType::StringPattern,
                        field_path: path.to_string(),
                        status: ValidationStatus::Pass,
                        message: format!("String matches pattern '{}'", pattern),
                        expected: Some(pattern.to_string()),
                        actual: Some(truncate_str(string_val, 50)),
                    });
                } else {
                    checks.push(ValidationCheck {
                        check_type: CheckType::StringPattern,
                        field_path: path.to_string(),
                        status: ValidationStatus::Fail,
                        message: format!(
                            "String does not match pattern '{}' at '{}'",
                            pattern, path
                        ),
                        expected: Some(pattern.to_string()),
                        actual: Some(truncate_str(string_val, 50)),
                    });
                }
            }
            Err(_) => {
                checks.push(ValidationCheck {
                    check_type: CheckType::StringPattern,
                    field_path: path.to_string(),
                    status: ValidationStatus::Warn,
                    message: format!("Invalid regex pattern in schema: '{}'", pattern),
                    expected: Some(pattern.to_string()),
                    actual: None,
                });
            }
        }
    }
}

/// Validate a value against an enum constraint.
fn validate_enum(
    enum_values: &[Value],
    value: &Value,
    path: &str,
    checks: &mut Vec<ValidationCheck>,
) {
    if enum_values.contains(value) {
        checks.push(ValidationCheck {
            check_type: CheckType::EnumValue,
            field_path: path.to_string(),
            status: ValidationStatus::Pass,
            message: "Value matches enum constraint".to_string(),
            expected: Some(format!("{:?}", enum_values)),
            actual: Some(value.to_string()),
        });
    } else {
        checks.push(ValidationCheck {
            check_type: CheckType::EnumValue,
            field_path: path.to_string(),
            status: ValidationStatus::Fail,
            message: format!(
                "Value '{}' is not in enum {:?} at '{}'",
                value, enum_values, path
            ),
            expected: Some(format!("{:?}", enum_values)),
            actual: Some(value.to_string()),
        });
    }
}

/// Get the JSON type name for a value.
fn json_type_name(value: &Value) -> &'static str {
    match value {
        Value::Null => "null",
        Value::Bool(_) => "boolean",
        Value::Number(n) => {
            if n.is_i64() || n.is_u64() {
                "integer"
            } else {
                "number"
            }
        }
        Value::String(_) => "string",
        Value::Array(_) => "array",
        Value::Object(_) => "object",
    }
}

/// Determine the overall validation status from individual checks.
fn determine_overall_status(checks: &[ValidationCheck]) -> ValidationStatus {
    if checks.is_empty() {
        return ValidationStatus::Skipped;
    }

    let has_fail = checks.iter().any(|c| c.status == ValidationStatus::Fail);
    let has_warn = checks.iter().any(|c| c.status == ValidationStatus::Warn);

    if has_fail {
        ValidationStatus::Fail
    } else if has_warn {
        ValidationStatus::Warn
    } else {
        ValidationStatus::Pass
    }
}

/// Truncate a string to a maximum length, adding "..." if truncated.
/// Respects UTF-8 character boundaries to prevent panics with multi-byte characters.
fn truncate_str(s: &str, max_len: usize) -> String {
    if s.len() <= max_len {
        s.to_string()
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::import::{ParsedMethod, ParsedPath, ParsedResponse, ParsedSpec};

    fn make_spec() -> ParsedSpec {
        ParsedSpec {
            title: "Test API".to_string(),
            version: "1.0.0".to_string(),
            paths: vec![
                ParsedPath {
                    path: "/users".to_string(),
                    methods: vec![ParsedMethod {
                        method: "GET".to_string(),
                        operation_id: None,
                        summary: None,
                        description: None,
                        folder_path: None,
                        responses: vec![ParsedResponse {
                            status_code: 200,
                            description: Some("Success".to_string()),
                            content_type: Some("application/json".to_string()),
                            example: None,
                            schema: Some(serde_json::json!({
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "required": ["id", "name"],
                                    "properties": {
                                        "id": { "type": "integer" },
                                        "name": { "type": "string" },
                                        "email": { "type": "string" }
                                    }
                                }
                            })),
                        }],
                    }],
                },
                ParsedPath {
                    path: "/users/{id}".to_string(),
                    methods: vec![ParsedMethod {
                        method: "GET".to_string(),
                        operation_id: None,
                        summary: None,
                        description: None,
                        folder_path: None,
                        responses: vec![
                            ParsedResponse {
                                status_code: 200,
                                description: Some("Success".to_string()),
                                content_type: Some("application/json".to_string()),
                                example: None,
                                schema: Some(serde_json::json!({
                                    "type": "object",
                                    "required": ["id", "name"],
                                    "properties": {
                                        "id": { "type": "integer" },
                                        "name": { "type": "string" },
                                        "email": { "type": "string" }
                                    }
                                })),
                            },
                            ParsedResponse {
                                status_code: 404,
                                description: Some("Not found".to_string()),
                                content_type: Some("application/json".to_string()),
                                example: None,
                                schema: None,
                            },
                        ],
                    }],
                },
            ],
            webhooks: Vec::new(),
        }
    }

    fn make_request(
        method: &str,
        path: &str,
        status_code: u16,
        content_type: &str,
        body: &str,
    ) -> RequestData {
        let mut headers = HashMap::new();
        headers.insert("content-type".to_string(), content_type.to_string());
        RequestData {
            id: "req-1".to_string(),
            method: method.to_string(),
            path: path.to_string(),
            status_code,
            response_headers: headers,
            response_body: Some(body.to_string()),
            timestamp: "2026-02-05T00:00:00Z".to_string(),
        }
    }

    #[test]
    fn test_valid_request_passes() {
        let spec = make_spec();
        let request = make_request(
            "GET",
            "/users",
            200,
            "application/json",
            r#"[{"id": 1, "name": "Alice", "email": "alice@example.com"}]"#,
        );

        let result = validate_request(&spec, &request);
        assert_eq!(result.status, ValidationStatus::Pass);
        assert!(result
            .checks
            .iter()
            .all(|c| c.status == ValidationStatus::Pass));
    }

    #[test]
    fn test_invalid_status_code_fails() {
        let spec = make_spec();
        let request = make_request("GET", "/users", 500, "application/json", "[]");

        let result = validate_request(&spec, &request);
        assert_eq!(result.status, ValidationStatus::Fail);
        assert!(result.checks.iter().any(|c| {
            c.check_type == CheckType::StatusCode && c.status == ValidationStatus::Fail
        }));
    }

    #[test]
    fn test_wrong_content_type_fails() {
        let spec = make_spec();
        let request = make_request("GET", "/users", 200, "text/html", "[]");

        let result = validate_request(&spec, &request);
        assert_eq!(result.status, ValidationStatus::Fail);
        assert!(result.checks.iter().any(|c| {
            c.check_type == CheckType::ContentType && c.status == ValidationStatus::Fail
        }));
    }

    #[test]
    fn test_missing_required_field_fails() {
        let spec = make_spec();
        let request = make_request(
            "GET",
            "/users/123",
            200,
            "application/json",
            r#"{"id": 1}"#, // missing "name"
        );

        let result = validate_request(&spec, &request);
        assert_eq!(result.status, ValidationStatus::Fail);
        assert!(result.checks.iter().any(|c| {
            c.check_type == CheckType::RequiredField && c.status == ValidationStatus::Fail
        }));
    }

    #[test]
    fn test_wrong_type_fails() {
        let spec = make_spec();
        let request = make_request(
            "GET",
            "/users/123",
            200,
            "application/json",
            r#"{"id": "not_a_number", "name": "Alice"}"#,
        );

        let result = validate_request(&spec, &request);
        assert_eq!(result.status, ValidationStatus::Fail);
        assert!(result.checks.iter().any(|c| {
            c.check_type == CheckType::FieldType
                && c.status == ValidationStatus::Fail
                && c.field_path.contains("id")
        }));
    }

    #[test]
    fn test_path_parameter_matching() {
        assert!(path_matches("/users/{id}", "/users/123"));
        assert!(path_matches(
            "/users/{id}/posts/{postId}",
            "/users/1/posts/42"
        ));
        assert!(!path_matches("/users/{id}", "/users/123/extra"));
        assert!(!path_matches("/users/{id}", "/products/123"));
        assert!(path_matches("/users", "/users"));
    }

    #[test]
    fn test_no_matching_operation_skipped() {
        let spec = make_spec();
        let request = make_request("DELETE", "/products", 200, "application/json", "{}");

        let result = validate_request(&spec, &request);
        assert_eq!(result.status, ValidationStatus::Skipped);
    }

    #[test]
    fn test_invalid_json_body_fails() {
        let spec = make_spec();
        let request = make_request(
            "GET",
            "/users/123",
            200,
            "application/json",
            "not valid json",
        );

        let result = validate_request(&spec, &request);
        assert_eq!(result.status, ValidationStatus::Fail);
    }

    #[test]
    fn test_content_type_with_charset_passes() {
        let spec = make_spec();
        let request = make_request(
            "GET",
            "/users",
            200,
            "application/json; charset=utf-8",
            "[]",
        );

        let result = validate_request(&spec, &request);
        // Should not fail on content-type (charset is ignored for comparison)
        let ct_check = result
            .checks
            .iter()
            .find(|c| c.check_type == CheckType::ContentType);
        assert!(ct_check.is_some());
        assert_eq!(ct_check.unwrap().status, ValidationStatus::Pass);
    }

    #[test]
    fn test_valid_404_response() {
        let spec = make_spec();
        let request = make_request(
            "GET",
            "/users/999",
            404,
            "application/json",
            r#"{"error": "Not found"}"#,
        );

        let result = validate_request(&spec, &request);
        // 404 is a valid status for /users/{id} GET
        let sc_check = result
            .checks
            .iter()
            .find(|c| c.check_type == CheckType::StatusCode);
        assert!(sc_check.is_some());
        assert_eq!(sc_check.unwrap().status, ValidationStatus::Pass);
    }

    #[test]
    fn test_array_items_validation() {
        let spec = make_spec();
        let request = make_request(
            "GET",
            "/users",
            200,
            "application/json",
            r#"[{"id": 1, "name": "Alice"}, {"id": "bad", "name": "Bob"}]"#,
        );

        let result = validate_request(&spec, &request);
        // Second item has invalid id type
        assert_eq!(result.status, ValidationStatus::Fail);
    }

    #[test]
    fn test_enum_validation() {
        let spec = ParsedSpec {
            title: "Test".to_string(),
            version: "1.0".to_string(),
            paths: vec![ParsedPath {
                path: "/status".to_string(),
                methods: vec![ParsedMethod {
                    method: "GET".to_string(),
                    operation_id: None,
                    summary: None,
                    description: None,
                    folder_path: None,
                    responses: vec![ParsedResponse {
                        status_code: 200,
                        description: None,
                        content_type: Some("application/json".to_string()),
                        example: None,
                        schema: Some(serde_json::json!({
                            "type": "object",
                            "properties": {
                                "status": {
                                    "type": "string",
                                    "enum": ["active", "inactive", "pending"]
                                }
                            }
                        })),
                    }],
                }],
            }],
            webhooks: Vec::new(),
        };

        // Valid enum value
        let request = make_request(
            "GET",
            "/status",
            200,
            "application/json",
            r#"{"status": "active"}"#,
        );
        let result = validate_request(&spec, &request);
        assert_eq!(result.status, ValidationStatus::Pass);

        // Invalid enum value
        let request = make_request(
            "GET",
            "/status",
            200,
            "application/json",
            r#"{"status": "deleted"}"#,
        );
        let result = validate_request(&spec, &request);
        assert_eq!(result.status, ValidationStatus::Fail);
    }
}
