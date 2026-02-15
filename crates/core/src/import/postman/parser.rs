//! Parser for Postman Collection v2.1 JSON files

use super::types::PostmanCollection;
use super::variables::extract_collection_variables;
use regex::Regex;
use std::collections::HashMap;

/// Parse a Postman Collection from JSON content
pub fn parse_postman_collection(content: &str) -> Result<PostmanCollection, String> {
    // Try to parse as JSON
    let collection: PostmanCollection =
        serde_json::from_str(content).map_err(|e| format!("Invalid JSON: {}", e))?;

    // Validate it's a v2.1 collection
    if !collection.is_v21() {
        return Err(format!(
            "Unsupported Postman Collection version. Expected v2.1, got schema: {}. \
            Please re-export from Postman using 'Collection v2.1' format.",
            collection.info.schema
        ));
    }

    Ok(collection)
}

/// Preview information extracted from a Postman collection
#[derive(Debug, Clone, serde::Serialize)]
pub struct PostmanPreview {
    pub name: String,
    pub description: Option<String>,
    pub request_count: usize,
    pub folder_count: usize,
    pub folders: Vec<FolderPreview>,
    pub requests: Vec<RequestPreview>,
    pub variables: Vec<VariablePreview>,
    pub unmapped_variables: Vec<String>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct FolderPreview {
    pub name: String,
    pub path: String,
    pub request_count: usize,
    pub requests: Vec<RequestPreview>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct RequestPreview {
    pub name: String,
    pub method: String,
    pub path: String,
    pub folder_path: String,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct VariablePreview {
    pub key: String,
    pub value: Option<String>,
    pub mapped_to: Option<String>,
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

/// Substitute collection variables and normalize path parameters for preview
fn normalize_path_for_preview(path: &str, collection_vars: &HashMap<String, String>) -> String {
    let mut result = path.to_string();

    // Substitute collection variables ({{var}} format)
    for (key, value) in collection_vars {
        result = result.replace(&format!("{{{{{}}}}}", key), value);
    }

    // Convert remaining {{dynamic}} variables to {dynamic} OpenAPI format (remove extra braces)
    let double_brace_re = Regex::new(r"\{\{([^}]+)\}\}").unwrap();
    result = double_brace_re.replace_all(&result, "{$1}").to_string();

    // Single brace {param} already in correct format
    result
}

/// Collect direct requests from a list of items (not recursive into subfolders)
fn collect_direct_requests(
    items: &[super::types::PostmanItem],
    folder_path: &str,
    collection_vars: &HashMap<String, String>,
) -> Vec<RequestPreview> {
    items
        .iter()
        .filter_map(|item| {
            if let Some(ref req) = item.request {
                let raw_url = req.url.raw();
                let path =
                    extract_path_from_url(&normalize_path_for_preview(&raw_url, collection_vars));
                Some(RequestPreview {
                    name: item.name.clone(),
                    method: req.method.to_uppercase(),
                    path,
                    folder_path: folder_path.to_string(),
                })
            } else {
                None
            }
        })
        .collect()
}

/// Recursively traverse folders and collect requests
fn traverse_folders(
    items: &[super::types::PostmanItem],
    parent_path: &str,
    folders: &mut Vec<FolderPreview>,
    all_requests: &mut Vec<RequestPreview>,
    collection_vars: &HashMap<String, String>,
) {
    for item in items {
        if item.is_folder() {
            let folder_path = if parent_path.is_empty() {
                item.name.clone()
            } else {
                format!("{}/{}", parent_path, item.name)
            };

            // Collect direct child requests in this folder
            let folder_requests =
                collect_direct_requests(&item.item, &folder_path, collection_vars);

            folders.push(FolderPreview {
                name: item.name.clone(),
                path: folder_path.clone(),
                request_count: folder_requests.len(),
                requests: folder_requests.clone(),
            });

            all_requests.extend(folder_requests);

            // Recurse into nested folders
            traverse_folders(
                &item.item,
                &folder_path,
                folders,
                all_requests,
                collection_vars,
            );
        }
    }
}

/// Parse collection and generate preview for UI
pub fn parse_postman_for_preview(content: &str) -> Result<PostmanPreview, String> {
    let collection = parse_postman_collection(content)?;
    let collection_vars = extract_collection_variables(&collection.variable);

    let mut folders = Vec::new();
    let mut all_requests = Vec::new();

    // First collect root-level requests (not in any folder)
    let root_requests = collect_direct_requests(&collection.item, "", &collection_vars);
    all_requests.extend(root_requests);

    // Then traverse folders
    traverse_folders(
        &collection.item,
        "",
        &mut folders,
        &mut all_requests,
        &collection_vars,
    );

    let request_count = all_requests.len();

    // Analyze variables for display
    let variables: Vec<VariablePreview> = collection
        .variable
        .iter()
        .filter(|v| !v.disabled)
        .map(|v| {
            let mapped = if v.key.starts_with('$') {
                super::variables::POSTMAN_DYNAMIC_MAP
                    .get(v.key.as_str())
                    .map(|s| s.to_string())
            } else {
                None
            };
            VariablePreview {
                key: v.key.clone(),
                value: v.value.clone(),
                mapped_to: mapped,
            }
        })
        .collect();

    // Find unmapped variables by scanning all content
    let mut all_text = String::new();
    fn collect_text(items: &[super::types::PostmanItem], text: &mut String) {
        for item in items {
            if let Some(ref req) = item.request {
                text.push_str(req.url.raw());
                for header in &req.header {
                    text.push_str(&header.value);
                }
                if let Some(ref body) = req.body {
                    if let Some(ref raw) = body.raw {
                        text.push_str(raw);
                    }
                }
            }
            collect_text(&item.item, text);
        }
    }
    collect_text(&collection.item, &mut all_text);

    let sub_result = super::variables::substitute_variables(&all_text, &collection_vars);
    let unmapped_variables = sub_result
        .warnings
        .iter()
        .filter_map(|w| {
            // Extract variable name from warning
            w.strip_prefix("Unknown variable: ")
                .or_else(|| w.strip_prefix("Unknown dynamic variable: "))
                .map(|s| s.to_string())
        })
        .collect();

    Ok(PostmanPreview {
        name: collection.info.name.clone(),
        description: collection.info.description.clone(),
        request_count,
        folder_count: folders.len(),
        folders,
        requests: all_requests,
        variables,
        unmapped_variables,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE_COLLECTION: &str = r#"{
        "info": {
            "name": "Test API",
            "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
        },
        "item": [
            {
                "name": "Users",
                "item": [
                    {
                        "name": "Get User",
                        "request": {
                            "method": "GET",
                            "url": "{{baseUrl}}/users/{{$guid}}"
                        },
                        "response": []
                    }
                ]
            }
        ],
        "variable": [
            {"key": "baseUrl", "value": "https://api.example.com"}
        ]
    }"#;

    #[test]
    fn test_parse_valid_collection() {
        let result = parse_postman_collection(SAMPLE_COLLECTION);
        assert!(result.is_ok());
        let collection = result.unwrap();
        assert_eq!(collection.info.name, "Test API");
        assert!(collection.is_v21());
    }

    #[test]
    fn test_parse_preview() {
        let result = parse_postman_for_preview(SAMPLE_COLLECTION);
        assert!(result.is_ok());
        let preview = result.unwrap();
        assert_eq!(preview.name, "Test API");
        assert_eq!(preview.request_count, 1);
        assert_eq!(preview.folder_count, 1);
        assert_eq!(preview.folders[0].name, "Users");
        assert_eq!(preview.folders[0].requests.len(), 1);
        assert_eq!(preview.folders[0].requests[0].name, "Get User");
        assert_eq!(preview.folders[0].requests[0].method, "GET");
        assert_eq!(preview.requests.len(), 1);
        assert_eq!(preview.requests[0].path, "/users/{$guid}");
    }

    #[test]
    fn test_reject_v20() {
        let v20 = r#"{
            "info": {
                "name": "Old API",
                "schema": "https://schema.getpostman.com/json/collection/v2.0.0/collection.json"
            },
            "item": []
        }"#;
        let result = parse_postman_collection(v20);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("v2.1"));
    }
}
