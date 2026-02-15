//! Convert Postman requests to API Dev Studio endpoints

use super::types::{PostmanCollection, PostmanItem, PostmanResponse};
use super::variables::{extract_collection_variables, substitute_variables};
use crate::import::parser::{ParsedMethod, ParsedPath, ParsedResponse, ParsedSpec};
use std::collections::HashMap;

/// Result of converting a Postman collection
#[derive(Debug)]
pub struct ConversionResult {
    pub spec: ParsedSpec,
    pub warnings: Vec<String>,
}

/// Convert a Postman collection to our internal ParsedSpec format
pub fn convert_postman_to_spec(collection: &PostmanCollection) -> ConversionResult {
    let collection_vars = extract_collection_variables(&collection.variable);
    let mut all_warnings = Vec::new();
    let mut paths: Vec<ParsedPath> = Vec::new();

    // Recursively process items
    process_items(
        &collection.item,
        "",
        &collection_vars,
        &mut paths,
        &mut all_warnings,
    );

    ConversionResult {
        spec: ParsedSpec {
            title: collection.info.name.clone(),
            version: "1.0.0".to_string(),
            paths,
            webhooks: Vec::new(),
        },
        warnings: all_warnings,
    }
}

fn process_items(
    items: &[PostmanItem],
    folder_path: &str,
    collection_vars: &HashMap<String, String>,
    paths: &mut Vec<ParsedPath>,
    warnings: &mut Vec<String>,
) {
    for item in items {
        if item.is_folder() {
            let new_folder_path = if folder_path.is_empty() {
                item.name.clone()
            } else {
                format!("{}/{}", folder_path, item.name)
            };
            process_items(
                &item.item,
                &new_folder_path,
                collection_vars,
                paths,
                warnings,
            );
        } else if let Some(ref request) = item.request {
            // Convert request to endpoint
            let url_result = substitute_variables(request.url.raw(), collection_vars);
            warnings.extend(url_result.warnings);

            // Extract path from URL (remove protocol and host)
            let path = extract_path_from_url(&url_result.text);

            // Get response from saved examples or use default
            let responses = convert_responses(&item.response, collection_vars, warnings);

            let method = ParsedMethod {
                method: request.method.to_uppercase(),
                operation_id: None,
                summary: Some(item.name.clone()),
                description: request.description.clone(),
                folder_path: Some(folder_path.to_string()),
                responses,
            };

            // Check if path already exists (paths use {id} OpenAPI format)
            if let Some(existing) = paths.iter_mut().find(|p| p.path == path) {
                existing.methods.push(method);
            } else {
                paths.push(ParsedPath {
                    path,
                    methods: vec![method],
                });
            }
        }
    }
}

/// Extract path from a full URL
fn extract_path_from_url(url: &str) -> String {
    // Remove protocol
    let without_protocol = url
        .strip_prefix("https://")
        .or_else(|| url.strip_prefix("http://"))
        .unwrap_or(url);

    // Find first slash after host
    if let Some(slash_pos) = without_protocol.find('/') {
        let path = &without_protocol[slash_pos..];
        // Remove query string
        if let Some(query_pos) = path.find('?') {
            path[..query_pos].to_string()
        } else {
            path.to_string()
        }
    } else {
        "/".to_string()
    }
}

/// Convert Postman responses to our format
fn convert_responses(
    responses: &[PostmanResponse],
    collection_vars: &HashMap<String, String>,
    warnings: &mut Vec<String>,
) -> Vec<ParsedResponse> {
    if responses.is_empty() {
        // Default response if no examples saved
        return vec![ParsedResponse {
            status_code: 200,
            description: Some("Success".to_string()),
            content_type: Some("application/json".to_string()),
            example: Some("{}".to_string()),
            schema: None,
        }];
    }

    responses
        .iter()
        .map(|r| {
            let body = r.body.as_ref().map(|b| {
                let result = substitute_variables(b, collection_vars);
                warnings.extend(result.warnings);
                result.text
            });

            let content_type = r
                .header
                .iter()
                .find(|h| h.key.to_lowercase() == "content-type")
                .map(|h| h.value.clone())
                .unwrap_or_else(|| "application/json".to_string());

            ParsedResponse {
                status_code: r.code.unwrap_or(200),
                description: Some(r.name.clone()),
                content_type: Some(content_type),
                example: body,
                schema: None,
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::import::postman::parser::parse_postman_collection;

    #[test]
    fn test_extract_path() {
        assert_eq!(
            extract_path_from_url("https://api.example.com/users"),
            "/users"
        );
        assert_eq!(
            extract_path_from_url("https://api.example.com/users?page=1"),
            "/users"
        );
        assert_eq!(extract_path_from_url("/users"), "/users");
    }

    #[test]
    fn test_convert_collection() {
        let json = r#"{
            "info": {
                "name": "Test API",
                "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
            },
            "item": [
                {
                    "name": "Get User",
                    "request": {
                        "method": "GET",
                        "url": "https://api.example.com/users/{id}"
                    },
                    "response": [
                        {
                            "name": "Success",
                            "code": 200,
                            "body": "{\"id\": 1, \"name\": \"John\"}",
                            "header": []
                        }
                    ]
                }
            ],
            "variable": []
        }"#;

        let collection = parse_postman_collection(json).unwrap();
        let result = convert_postman_to_spec(&collection);

        assert_eq!(result.spec.title, "Test API");
        assert_eq!(result.spec.paths.len(), 1);
        assert_eq!(result.spec.paths[0].path, "/users/{id}");
        assert_eq!(result.spec.paths[0].methods[0].method, "GET");
        assert_eq!(
            result.spec.paths[0].methods[0].responses[0].status_code,
            200
        );
    }
}
