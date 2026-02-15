use super::generator::generate_mock_body;
use super::{ParsedMethod, ParsedResponse, ParsedSpec};
use crate::models::{
    EndpointConfig, EndpointType, HttpMethod, NewEndpoint, ResponseConfig, ResponseType,
    ResponseVariation, WebhookConfig,
};
use std::collections::HashMap;
use uuid::Uuid;

pub fn convert_to_endpoints(
    spec: &ParsedSpec,
    project_id: &str,
) -> Result<Vec<NewEndpoint>, String> {
    let mut endpoints = Vec::new();

    // Convert paths to mock endpoints
    for path in &spec.paths {
        for method in &path.methods {
            let endpoint = convert_method_to_endpoint(project_id, &path.path, method)?;
            endpoints.push(endpoint);
        }
    }

    // Convert webhooks to webhook listener + mock replay endpoint pairs
    for webhook in &spec.webhooks {
        for method in &webhook.methods {
            let (listener, mock) =
                convert_webhook_to_endpoints(project_id, &webhook.path, method)?;
            endpoints.push(listener);
            endpoints.push(mock);
        }
    }

    Ok(endpoints)
}

fn convert_method_to_endpoint(
    project_id: &str,
    path: &str,
    method: &ParsedMethod,
) -> Result<NewEndpoint, String> {
    // Generate endpoint name (use operation_id as name if available)
    let name = generate_endpoint_name(&method.method, path, &method.operation_id, &method.summary);

    // Parse HTTP method
    let http_method = parse_http_method(&method.method)?;

    // Find primary response (first 2xx)
    let primary_response = method
        .responses
        .iter()
        .find(|r| r.status_code >= 200 && r.status_code < 300)
        .or_else(|| method.responses.first())
        .ok_or_else(|| "No responses defined".to_string())?;

    // Generate response body
    let body = generate_mock_body(
        primary_response.schema.as_ref(),
        primary_response.example.as_deref(),
    )?;

    // Create variations for non-primary responses
    let variations = create_variations(&method.responses, primary_response.status_code)?;

    // Calculate response type
    let response_type = if variations.is_empty() {
        ResponseType::Static
    } else {
        ResponseType::Random
    };

    let config = EndpointConfig::Mock {
        response: ResponseConfig {
            response_type,
            status_code: primary_response.status_code,
            headers: get_default_headers(primary_response),
            body,
            delay: None,
            variations: if variations.is_empty() {
                None
            } else {
                Some(variations)
            },
            strict_templates: true,
            callbacks: None,
        },
    };

    Ok(NewEndpoint {
        project_id: project_id.to_string(),
        endpoint_type: EndpointType::Mock,
        name,
        path: path.to_string(),
        method: http_method,
        config,
        operation_id: method.operation_id.clone(),
    })
}

fn parse_http_method(method: &str) -> Result<HttpMethod, String> {
    match method.to_uppercase().as_str() {
        "GET" => Ok(HttpMethod::GET),
        "POST" => Ok(HttpMethod::POST),
        "PUT" => Ok(HttpMethod::PUT),
        "PATCH" => Ok(HttpMethod::PATCH),
        "DELETE" => Ok(HttpMethod::DELETE),
        "OPTIONS" => Ok(HttpMethod::OPTIONS),
        "HEAD" => Ok(HttpMethod::HEAD),
        _ => Err(format!("Unknown HTTP method: {}", method)),
    }
}

fn generate_endpoint_name(
    method: &str,
    path: &str,
    operation_id: &Option<String>,
    summary: &Option<String>,
) -> String {
    // Priority: operation_id > summary > method + path
    if let Some(op_id) = operation_id {
        return humanize_name(op_id);
    }

    if let Some(sum) = summary {
        if !sum.is_empty() {
            return sum.clone();
        }
    }

    // Fallback: "GET /users/{id}"
    format!("{} {}", method, path)
}

fn humanize_name(name: &str) -> String {
    // Convert camelCase or snake_case to Title Case
    let mut result = String::new();
    let mut prev_lower = false;

    for (i, ch) in name.chars().enumerate() {
        if i == 0 {
            result.push(ch.to_uppercase().next().unwrap());
            prev_lower = ch.is_lowercase();
        } else if ch == '_' || ch == '-' {
            result.push(' ');
            prev_lower = false;
        } else if ch.is_uppercase() && prev_lower {
            result.push(' ');
            result.push(ch);
            prev_lower = false;
        } else {
            result.push(ch);
            prev_lower = ch.is_lowercase();
        }
    }

    result
}

fn create_variations(
    responses: &[ParsedResponse],
    primary_status: u16,
) -> Result<Vec<ResponseVariation>, String> {
    let non_primary: Vec<_> = responses
        .iter()
        .filter(|r| r.status_code != primary_status)
        .collect();

    if non_primary.is_empty() {
        return Ok(vec![]);
    }

    // Calculate weights based on status code category
    let total = non_primary.len();
    let mut variations = Vec::new();

    for response in non_primary {
        let weight = calculate_default_weight(response.status_code, total);

        let body = generate_mock_body(response.schema.as_ref(), response.example.as_deref())
            .unwrap_or_else(|_| "{}".to_string());

        variations.push(ResponseVariation {
            id: Uuid::new_v4().to_string(),
            status_code: response.status_code,
            headers: get_default_headers(response),
            body,
            weight: Some(weight),
            delay: None,
            condition: None,
            callbacks: None,
        });
    }

    // Normalize weights to sum to 100
    normalize_weights(&mut variations);

    Ok(variations)
}

fn calculate_default_weight(status_code: u16, total: usize) -> u8 {
    // Distribute weights based on status code category
    let base_weight = match status_code {
        200..=299 => 40.0 / total as f64, // Success responses share 40%
        400..=499 => 35.0 / total as f64, // Client errors share 35%
        500..=599 => 25.0 / total as f64, // Server errors share 25%
        _ => 100.0 / total as f64,
    };

    base_weight.round() as u8
}

fn normalize_weights(variations: &mut [ResponseVariation]) {
    // Use u32 for sum to prevent overflow with many variations
    let total: u32 = variations
        .iter()
        .map(|v| v.weight.unwrap_or(0) as u32)
        .sum();

    if total == 0 {
        // Distribute evenly
        let count = variations.len() as u32;
        if count == 0 {
            return;
        }
        let each = (100u32 / count).min(255) as u8;
        for var in variations.iter_mut() {
            var.weight = Some(each);
        }
        // Give remainder to first
        if !variations.is_empty() {
            let remainder = 100u32.saturating_sub(each as u32 * count);
            let first_weight = (each as u32 + remainder).min(255) as u8;
            variations[0].weight = Some(first_weight);
        }
    } else if total != 100 {
        // Scale all weights proportionally to sum to 100
        if total > 0 {
            for var in variations.iter_mut() {
                let current = var.weight.unwrap_or(0) as u32;
                let scaled = (current * 100 / total).min(255) as u8;
                var.weight = Some(scaled);
            }

            // Recalculate and add any remainder to first variation
            let new_total: u32 = variations
                .iter()
                .map(|v| v.weight.unwrap_or(0) as u32)
                .sum();
            if !variations.is_empty() && new_total < 100 {
                let current = variations[0].weight.unwrap_or(0) as u32;
                let remainder = 100 - new_total;
                variations[0].weight = Some((current + remainder).min(255) as u8);
            }
        }
    }
}

fn get_default_headers(response: &ParsedResponse) -> HashMap<String, String> {
    let mut headers = HashMap::new();

    if let Some(content_type) = &response.content_type {
        headers.insert("Content-Type".to_string(), content_type.clone());
    } else {
        headers.insert("Content-Type".to_string(), "application/json".to_string());
    }

    headers
}

/// Convert a webhook method into a pair of endpoints:
///
/// 1. **Webhook listener** (`EndpointType::Webhook`): Captures incoming POST
///    from external services at the webhook path.
/// 2. **Mock replay** (`EndpointType::Mock`): Simulates the webhook payload
///    for offline testing at `{path}/replay`.
fn convert_webhook_to_endpoints(
    project_id: &str,
    path: &str,
    method: &ParsedMethod,
) -> Result<(NewEndpoint, NewEndpoint), String> {
    let base_name =
        generate_endpoint_name(&method.method, path, &method.operation_id, &method.summary);

    // 1. Webhook listener endpoint
    let listener = NewEndpoint {
        project_id: project_id.to_string(),
        endpoint_type: EndpointType::Webhook,
        name: base_name.clone(),
        path: path.to_string(),
        method: HttpMethod::POST, // Webhooks are almost always POST
        config: EndpointConfig::Webhook {
            webhook: WebhookConfig {
                forward_to: None,
                forward_headers: true,
                auto_respond: true,
                response_body: Some("{}".to_string()),
            },
        },
        operation_id: method.operation_id.clone(),
    };

    // 2. Mock replay endpoint -- use the webhook's response body schema as mock body
    let body = method
        .responses
        .iter()
        .find(|r| r.status_code >= 200 && r.status_code < 300)
        .or_else(|| method.responses.first())
        .map(|r| {
            generate_mock_body(r.schema.as_ref(), r.example.as_deref())
                .unwrap_or_else(|_| "{}".to_string())
        })
        .unwrap_or_else(|| "{}".to_string());

    let mut headers = HashMap::new();
    headers.insert("Content-Type".to_string(), "application/json".to_string());

    let replay = NewEndpoint {
        project_id: project_id.to_string(),
        endpoint_type: EndpointType::Mock,
        name: format!("{} (Replay)", base_name),
        path: format!("{}/replay", path),
        method: HttpMethod::POST,
        config: EndpointConfig::Mock {
            response: ResponseConfig {
                response_type: ResponseType::Static,
                status_code: 200,
                headers,
                body,
                delay: None,
                variations: None,
                strict_templates: true,
                callbacks: None,
            },
        },
        operation_id: method.operation_id.clone(),
    };

    Ok((listener, replay))
}

#[cfg(test)]
mod tests {
    use super::super::{ParsedMethod, ParsedPath, ParsedResponse, ParsedSpec};
    use super::*;

    fn create_basic_spec() -> ParsedSpec {
        ParsedSpec {
            title: "Test API".to_string(),
            version: "1.0.0".to_string(),
            paths: vec![ParsedPath {
                path: "/users".to_string(),
                methods: vec![ParsedMethod {
                    method: "GET".to_string(),
                    operation_id: Some("listUsers".to_string()),
                    summary: Some("List all users".to_string()),
                    description: None,
                    folder_path: None,
                    responses: vec![ParsedResponse {
                        status_code: 200,
                        description: Some("Success".to_string()),
                        content_type: Some("application/json".to_string()),
                        example: Some(r#"[{"id": 1, "name": "John"}]"#.to_string()),
                        schema: None,
                    }],
                }],
            }],
            webhooks: Vec::new(),
        }
    }

    mod convert_to_endpoints_tests {
        use super::*;

        #[test]
        fn test_basic_conversion() {
            let spec = create_basic_spec();
            let endpoints = convert_to_endpoints(&spec, "project-1").unwrap();

            assert_eq!(endpoints.len(), 1);
            assert_eq!(endpoints[0].path, "/users");
            assert!(matches!(endpoints[0].method, HttpMethod::GET));
        }

        #[test]
        fn test_multiple_methods_same_path() {
            let spec = ParsedSpec {
                title: "Test API".to_string(),
                version: "1.0.0".to_string(),
                paths: vec![ParsedPath {
                    path: "/users".to_string(),
                    methods: vec![
                        ParsedMethod {
                            method: "GET".to_string(),
                            operation_id: None,
                            summary: None,
                            description: None,
                            folder_path: None,
                            responses: vec![ParsedResponse {
                                status_code: 200,
                                description: None,
                                content_type: None,
                                example: None,
                                schema: None,
                            }],
                        },
                        ParsedMethod {
                            method: "POST".to_string(),
                            operation_id: None,
                            summary: None,
                            description: None,
                            folder_path: None,
                            responses: vec![ParsedResponse {
                                status_code: 201,
                                description: None,
                                content_type: None,
                                example: None,
                                schema: None,
                            }],
                        },
                    ],
                }],
                webhooks: Vec::new(),
            };

            let endpoints = convert_to_endpoints(&spec, "project-1").unwrap();

            assert_eq!(endpoints.len(), 2);
            assert!(matches!(endpoints[0].method, HttpMethod::GET));
            assert!(matches!(endpoints[1].method, HttpMethod::POST));
        }

        #[test]
        fn test_multiple_paths() {
            let spec = ParsedSpec {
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
                                description: None,
                                content_type: None,
                                example: None,
                                schema: None,
                            }],
                        }],
                    },
                    ParsedPath {
                        path: "/products".to_string(),
                        methods: vec![ParsedMethod {
                            method: "GET".to_string(),
                            operation_id: None,
                            summary: None,
                            description: None,
                            folder_path: None,
                            responses: vec![ParsedResponse {
                                status_code: 200,
                                description: None,
                                content_type: None,
                                example: None,
                                schema: None,
                            }],
                        }],
                    },
                ],
                webhooks: Vec::new(),
            };

            let endpoints = convert_to_endpoints(&spec, "project-1").unwrap();

            assert_eq!(endpoints.len(), 2);
            assert_eq!(endpoints[0].path, "/users");
            assert_eq!(endpoints[1].path, "/products");
        }

        #[test]
        fn test_empty_spec() {
            let spec = ParsedSpec {
                title: "Empty API".to_string(),
                version: "1.0.0".to_string(),
                paths: vec![],
                webhooks: Vec::new(),
            };

            let endpoints = convert_to_endpoints(&spec, "project-1").unwrap();

            assert!(endpoints.is_empty());
        }

        #[test]
        fn test_project_id_assignment() {
            let spec = create_basic_spec();
            let endpoints = convert_to_endpoints(&spec, "my-project-id").unwrap();

            assert_eq!(endpoints[0].project_id, "my-project-id");
        }
    }

    mod parse_http_method_tests {
        use super::*;

        #[test]
        fn test_all_methods() {
            assert!(matches!(parse_http_method("GET"), Ok(HttpMethod::GET)));
            assert!(matches!(parse_http_method("POST"), Ok(HttpMethod::POST)));
            assert!(matches!(parse_http_method("PUT"), Ok(HttpMethod::PUT)));
            assert!(matches!(parse_http_method("PATCH"), Ok(HttpMethod::PATCH)));
            assert!(matches!(
                parse_http_method("DELETE"),
                Ok(HttpMethod::DELETE)
            ));
            assert!(matches!(
                parse_http_method("OPTIONS"),
                Ok(HttpMethod::OPTIONS)
            ));
            assert!(matches!(parse_http_method("HEAD"), Ok(HttpMethod::HEAD)));
        }

        #[test]
        fn test_case_insensitive() {
            assert!(matches!(parse_http_method("get"), Ok(HttpMethod::GET)));
            assert!(matches!(parse_http_method("Get"), Ok(HttpMethod::GET)));
            assert!(matches!(parse_http_method("GEt"), Ok(HttpMethod::GET)));
        }

        #[test]
        fn test_unknown_method() {
            let result = parse_http_method("INVALID");
            assert!(result.is_err());
            assert!(result.unwrap_err().contains("Unknown HTTP method"));
        }
    }

    mod generate_endpoint_name_tests {
        use super::*;

        #[test]
        fn test_uses_operation_id_when_available() {
            let name =
                generate_endpoint_name("GET", "/users", &Some("listUsers".to_string()), &None);
            assert_eq!(name, "List Users");
        }

        #[test]
        fn test_uses_summary_when_no_operation_id() {
            let name =
                generate_endpoint_name("GET", "/users", &None, &Some("Get all users".to_string()));
            assert_eq!(name, "Get all users");
        }

        #[test]
        fn test_fallback_to_method_path() {
            let name = generate_endpoint_name("GET", "/users", &None, &None);
            assert_eq!(name, "GET /users");
        }

        #[test]
        fn test_empty_summary_uses_fallback() {
            let name = generate_endpoint_name("POST", "/users", &None, &Some("".to_string()));
            assert_eq!(name, "POST /users");
        }
    }

    mod humanize_name_tests {
        use super::*;

        #[test]
        fn test_camel_case() {
            assert_eq!(humanize_name("getUserById"), "Get User By Id");
        }

        #[test]
        fn test_snake_case() {
            assert_eq!(humanize_name("get_user_by_id"), "Get user by id");
        }

        #[test]
        fn test_kebab_case() {
            assert_eq!(humanize_name("get-user-by-id"), "Get user by id");
        }

        #[test]
        fn test_single_word() {
            assert_eq!(humanize_name("users"), "Users");
        }

        #[test]
        fn test_already_title_case() {
            assert_eq!(humanize_name("GetUser"), "Get User");
        }
    }

    mod response_config_tests {
        use super::*;

        #[test]
        fn test_uses_example_when_available() {
            let spec = ParsedSpec {
                title: "Test".to_string(),
                version: "1.0".to_string(),
                paths: vec![ParsedPath {
                    path: "/test".to_string(),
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
                            example: Some(r#"{"test": true}"#.to_string()),
                            schema: None,
                        }],
                    }],
                }],
                webhooks: Vec::new(),
            };

            let endpoints = convert_to_endpoints(&spec, "proj").unwrap();

            if let EndpointConfig::Mock { response } = &endpoints[0].config {
                assert_eq!(response.body, r#"{"test": true}"#);
            } else {
                panic!("Expected Mock config");
            }
        }

        #[test]
        fn test_content_type_header() {
            let spec = ParsedSpec {
                title: "Test".to_string(),
                version: "1.0".to_string(),
                paths: vec![ParsedPath {
                    path: "/test".to_string(),
                    methods: vec![ParsedMethod {
                        method: "GET".to_string(),
                        operation_id: None,
                        summary: None,
                        description: None,
                        folder_path: None,
                        responses: vec![ParsedResponse {
                            status_code: 200,
                            description: None,
                            content_type: Some("text/plain".to_string()),
                            example: Some("hello".to_string()),
                            schema: None,
                        }],
                    }],
                }],
                webhooks: Vec::new(),
            };

            let endpoints = convert_to_endpoints(&spec, "proj").unwrap();

            if let EndpointConfig::Mock { response } = &endpoints[0].config {
                assert_eq!(
                    response.headers.get("Content-Type"),
                    Some(&"text/plain".to_string())
                );
            } else {
                panic!("Expected Mock config");
            }
        }

        #[test]
        fn test_default_content_type() {
            let spec = ParsedSpec {
                title: "Test".to_string(),
                version: "1.0".to_string(),
                paths: vec![ParsedPath {
                    path: "/test".to_string(),
                    methods: vec![ParsedMethod {
                        method: "GET".to_string(),
                        operation_id: None,
                        summary: None,
                        description: None,
                        folder_path: None,
                        responses: vec![ParsedResponse {
                            status_code: 200,
                            description: None,
                            content_type: None,
                            example: None,
                            schema: None,
                        }],
                    }],
                }],
                webhooks: Vec::new(),
            };

            let endpoints = convert_to_endpoints(&spec, "proj").unwrap();

            if let EndpointConfig::Mock { response } = &endpoints[0].config {
                assert_eq!(
                    response.headers.get("Content-Type"),
                    Some(&"application/json".to_string())
                );
            } else {
                panic!("Expected Mock config");
            }
        }
    }

    mod response_variations_tests {
        use super::*;

        #[test]
        fn test_no_variations_for_single_response() {
            let spec = ParsedSpec {
                title: "Test".to_string(),
                version: "1.0".to_string(),
                paths: vec![ParsedPath {
                    path: "/test".to_string(),
                    methods: vec![ParsedMethod {
                        method: "GET".to_string(),
                        operation_id: None,
                        summary: None,
                        description: None,
                        folder_path: None,
                        responses: vec![ParsedResponse {
                            status_code: 200,
                            description: None,
                            content_type: None,
                            example: None,
                            schema: None,
                        }],
                    }],
                }],
                webhooks: Vec::new(),
            };

            let endpoints = convert_to_endpoints(&spec, "proj").unwrap();

            if let EndpointConfig::Mock { response } = &endpoints[0].config {
                assert!(
                    response.variations.is_none()
                        || response.variations.as_ref().unwrap().is_empty()
                );
                assert!(matches!(response.response_type, ResponseType::Static));
            } else {
                panic!("Expected Mock config");
            }
        }

        #[test]
        fn test_creates_variations_for_multiple_responses() {
            let spec = ParsedSpec {
                title: "Test".to_string(),
                version: "1.0".to_string(),
                paths: vec![ParsedPath {
                    path: "/test".to_string(),
                    methods: vec![ParsedMethod {
                        method: "GET".to_string(),
                        operation_id: None,
                        summary: None,
                        description: None,
                        folder_path: None,
                        responses: vec![
                            ParsedResponse {
                                status_code: 200,
                                description: None,
                                content_type: None,
                                example: Some(r#"{"ok": true}"#.to_string()),
                                schema: None,
                            },
                            ParsedResponse {
                                status_code: 404,
                                description: None,
                                content_type: None,
                                example: Some(r#"{"error": "Not found"}"#.to_string()),
                                schema: None,
                            },
                        ],
                    }],
                }],
                webhooks: Vec::new(),
            };

            let endpoints = convert_to_endpoints(&spec, "proj").unwrap();

            if let EndpointConfig::Mock { response } = &endpoints[0].config {
                assert!(response.variations.is_some());
                let variations = response.variations.as_ref().unwrap();
                assert_eq!(variations.len(), 1);
                assert_eq!(variations[0].status_code, 404);
                assert!(matches!(response.response_type, ResponseType::Random));
            } else {
                panic!("Expected Mock config");
            }
        }

        #[test]
        fn test_primary_response_is_first_2xx() {
            let spec = ParsedSpec {
                title: "Test".to_string(),
                version: "1.0".to_string(),
                paths: vec![ParsedPath {
                    path: "/test".to_string(),
                    methods: vec![ParsedMethod {
                        method: "GET".to_string(),
                        operation_id: None,
                        summary: None,
                        description: None,
                        folder_path: None,
                        responses: vec![
                            ParsedResponse {
                                status_code: 400,
                                description: None,
                                content_type: None,
                                example: None,
                                schema: None,
                            },
                            ParsedResponse {
                                status_code: 201,
                                description: None,
                                content_type: None,
                                example: None,
                                schema: None,
                            },
                            ParsedResponse {
                                status_code: 200,
                                description: None,
                                content_type: None,
                                example: None,
                                schema: None,
                            },
                        ],
                    }],
                }],
                webhooks: Vec::new(),
            };

            let endpoints = convert_to_endpoints(&spec, "proj").unwrap();

            if let EndpointConfig::Mock { response } = &endpoints[0].config {
                // 201 is the first 2xx, so it should be primary
                assert_eq!(response.status_code, 201);
            } else {
                panic!("Expected Mock config");
            }
        }
    }

    mod operation_id_tests {
        use super::*;

        #[test]
        fn test_operation_id_preserved() {
            let spec = ParsedSpec {
                title: "Test".to_string(),
                version: "1.0".to_string(),
                paths: vec![ParsedPath {
                    path: "/users".to_string(),
                    methods: vec![ParsedMethod {
                        method: "GET".to_string(),
                        operation_id: Some("getUsers".to_string()),
                        summary: None,
                        description: None,
                        folder_path: None,
                        responses: vec![ParsedResponse {
                            status_code: 200,
                            description: None,
                            content_type: None,
                            example: None,
                            schema: None,
                        }],
                    }],
                }],
                webhooks: Vec::new(),
            };

            let endpoints = convert_to_endpoints(&spec, "proj").unwrap();

            assert_eq!(endpoints[0].operation_id, Some("getUsers".to_string()));
        }
    }
}
