use super::resolver::RefResolver;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedSpec {
    pub title: String,
    pub version: String,
    pub paths: Vec<ParsedPath>,
    #[serde(default)]
    pub webhooks: Vec<ParsedPath>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedPath {
    pub path: String,
    pub methods: Vec<ParsedMethod>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedMethod {
    pub method: String,
    pub operation_id: Option<String>,
    pub summary: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub folder_path: Option<String>,
    pub responses: Vec<ParsedResponse>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedResponse {
    pub status_code: u16,
    pub description: Option<String>,
    pub content_type: Option<String>,
    pub example: Option<String>,
    pub schema: Option<serde_json::Value>,
}

pub fn parse_openapi_spec(file_path: &str) -> Result<ParsedSpec, String> {
    let file_content =
        fs::read_to_string(file_path).map_err(|e| format!("Failed to read file: {}", e))?;

    let path = Path::new(file_path);
    let extension = path
        .extension()
        .and_then(|s| s.to_str())
        .ok_or_else(|| "File has no extension".to_string())?;

    let openapi_doc = match extension.to_lowercase().as_str() {
        "json" => parse_json(&file_content)?,
        "yaml" | "yml" => parse_yaml(&file_content)?,
        _ => return Err(format!("Unsupported file type: {}", extension)),
    };

    // Also parse as raw value for webhook extraction
    let raw_value: serde_json::Value = serde_json::from_str(&file_content)
        .or_else(|_| serde_yml::from_str(&file_content))
        .unwrap_or_default();

    let mut spec = extract_spec_info(&openapi_doc)?;

    // Extract webhooks from raw value (openapiv3 crate lacks webhooks field)
    if let Some(webhooks) = raw_value.get("webhooks").and_then(|w| w.as_object()) {
        let resolver = RefResolver::new(openapi_doc.components.as_ref());
        let webhook_paths = extract_webhooks(webhooks, &resolver);
        spec.webhooks = webhook_paths;
    }

    Ok(spec)
}

/// Parse OpenAPI content directly from a string.
/// Returns a generic error if the content is not a valid OpenAPI spec,
/// without exposing the file contents in error messages.
///
/// Security: This function is used to validate files before processing,
/// preventing path traversal attacks that could read arbitrary files.
pub fn parse_openapi_content(content: &str) -> Result<ParsedSpec, String> {
    let openapi_doc = parse_json(content)
        .or_else(|_| parse_yaml(content))
        .map_err(|_| "Invalid OpenAPI specification: file is not valid JSON or YAML".to_string())?;

    if openapi_doc.openapi.is_empty() {
        return Err("Invalid OpenAPI specification: missing 'openapi' version field".to_string());
    }

    if openapi_doc.info.title.is_empty() {
        return Err("Invalid OpenAPI specification: missing 'info.title' field".to_string());
    }

    // Also parse as raw value for webhook extraction
    let raw_value: serde_json::Value = serde_json::from_str(content)
        .or_else(|_| serde_yml::from_str(content))
        .unwrap_or_default();

    let mut spec = extract_spec_info(&openapi_doc)?;

    // Extract webhooks from raw value (openapiv3 crate lacks webhooks field)
    if let Some(webhooks) = raw_value.get("webhooks").and_then(|w| w.as_object()) {
        let resolver = RefResolver::new(openapi_doc.components.as_ref());
        let webhook_paths = extract_webhooks(webhooks, &resolver);
        spec.webhooks = webhook_paths;
    }

    Ok(spec)
}

fn parse_json(content: &str) -> Result<openapiv3::OpenAPI, String> {
    serde_json::from_str(content).map_err(|e| format!("Invalid JSON: {}", e))
}

fn parse_yaml(content: &str) -> Result<openapiv3::OpenAPI, String> {
    serde_yml::from_str(content).map_err(|e| format!("Invalid YAML: {}", e))
}

fn extract_spec_info(doc: &openapiv3::OpenAPI) -> Result<ParsedSpec, String> {
    let resolver = RefResolver::new(doc.components.as_ref());
    let mut paths = Vec::new();

    for (path_str, path_item) in &doc.paths.paths {
        let parsed_path = extract_path_operations(path_str, path_item, &resolver)?;
        if !parsed_path.methods.is_empty() {
            paths.push(parsed_path);
        }
    }

    Ok(ParsedSpec {
        title: doc.info.title.clone(),
        version: doc.info.version.clone(),
        paths,
        webhooks: Vec::new(),
    })
}

fn extract_path_operations(
    path: &str,
    path_item: &openapiv3::ReferenceOr<openapiv3::PathItem>,
    resolver: &RefResolver,
) -> Result<ParsedPath, String> {
    let path_item = match resolver.resolve_path_item(path_item) {
        Some(item) => item,
        None => {
            // Unresolvable reference -- skip silently instead of erroring
            return Ok(ParsedPath {
                path: path.to_string(),
                methods: Vec::new(),
            });
        }
    };

    let mut methods = Vec::new();

    if let Some(op) = &path_item.get {
        methods.push(extract_operation("GET", op, resolver)?);
    }
    if let Some(op) = &path_item.post {
        methods.push(extract_operation("POST", op, resolver)?);
    }
    if let Some(op) = &path_item.put {
        methods.push(extract_operation("PUT", op, resolver)?);
    }
    if let Some(op) = &path_item.patch {
        methods.push(extract_operation("PATCH", op, resolver)?);
    }
    if let Some(op) = &path_item.delete {
        methods.push(extract_operation("DELETE", op, resolver)?);
    }
    if let Some(op) = &path_item.options {
        methods.push(extract_operation("OPTIONS", op, resolver)?);
    }
    if let Some(op) = &path_item.head {
        methods.push(extract_operation("HEAD", op, resolver)?);
    }

    Ok(ParsedPath {
        path: path.to_string(),
        methods,
    })
}

fn extract_operation(
    method: &str,
    operation: &openapiv3::Operation,
    resolver: &RefResolver,
) -> Result<ParsedMethod, String> {
    let responses = extract_responses(&operation.responses, resolver)?;

    Ok(ParsedMethod {
        method: method.to_string(),
        operation_id: operation.operation_id.clone(),
        summary: operation.summary.clone(),
        description: operation.description.clone(),
        folder_path: None,
        responses,
    })
}

fn extract_responses(
    responses: &openapiv3::Responses,
    resolver: &RefResolver,
) -> Result<Vec<ParsedResponse>, String> {
    let mut parsed_responses = Vec::new();

    for (status_code, response_ref) in &responses.responses {
        let status = match status_code {
            openapiv3::StatusCode::Code(code) => *code,
            openapiv3::StatusCode::Range(_) => continue,
        };

        // Use resolver to follow $ref responses
        let response = match resolver.resolve_response(response_ref) {
            Some(item) => item,
            None => continue, // Unresolvable ref -- skip
        };

        if let Some(media_type) = response.content.get("application/json") {
            let parsed_response = ParsedResponse {
                status_code: status,
                description: Some(response.description.clone()),
                content_type: Some("application/json".to_string()),
                example: extract_example(media_type, resolver),
                schema: extract_schema(media_type, resolver),
            };
            parsed_responses.push(parsed_response);
            continue;
        }

        parsed_responses.push(ParsedResponse {
            status_code: status,
            description: Some(response.description.clone()),
            content_type: None,
            example: None,
            schema: None,
        });
    }

    Ok(parsed_responses)
}

fn extract_example(media_type: &openapiv3::MediaType, resolver: &RefResolver) -> Option<String> {
    // Try direct example first
    if let Some(example) = &media_type.example {
        return Some(serde_json::to_string(example).ok()?);
    }

    // Try first example from examples map, resolving refs
    if let Some((_, first_example)) = media_type.examples.iter().next() {
        if let Some(ex) = resolver.resolve_example(first_example) {
            if let Some(value) = &ex.value {
                return Some(serde_json::to_string(value).ok()?);
            }
        }
    }

    None
}

fn extract_schema(
    media_type: &openapiv3::MediaType,
    resolver: &RefResolver,
) -> Option<serde_json::Value> {
    let schema_ref = media_type.schema.as_ref()?;

    // Use resolver to follow $ref schemas
    let schema = resolver.resolve_schema(schema_ref)?;
    serde_json::to_value(schema).ok()
}

/// Extract webhooks from the raw JSON `webhooks` object.
///
/// The OpenAPI 3.1 `webhooks` field has the shape `Map<String, PathItem | Reference>`.
/// Since the `openapiv3` crate (v2.x) doesn't expose this field, we deserialize
/// each entry from the raw JSON into an `openapiv3::PathItem`.
fn extract_webhooks(
    webhooks: &serde_json::Map<String, serde_json::Value>,
    resolver: &RefResolver,
) -> Vec<ParsedPath> {
    let mut parsed_webhooks = Vec::new();

    for (name, path_item_value) in webhooks {
        // Try to deserialize as PathItem
        if let Ok(path_item) = serde_json::from_value::<openapiv3::PathItem>(path_item_value.clone())
        {
            let ref_or = openapiv3::ReferenceOr::Item(path_item);
            let webhook_path = format!("/webhooks/{}", name);
            match extract_path_operations(&webhook_path, &ref_or, resolver) {
                Ok(mut parsed) => {
                    // Tag each method with the webhook folder
                    for method in &mut parsed.methods {
                        method.folder_path = Some(format!("webhooks/{}", name));
                    }
                    if !parsed.methods.is_empty() {
                        parsed_webhooks.push(parsed);
                    }
                }
                Err(_) => continue, // Skip unparseable webhook entries
            }
        }
        // Skip $ref webhooks (would need external fetch)
    }

    parsed_webhooks
}
