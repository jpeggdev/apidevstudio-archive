//! OpenAPI 3.0 Specification Exporter
//!
//! Generates OpenAPI 3.0 specifications from Mock endpoints.

use indexmap::IndexMap;
use openapiv3::{
    Components, Contact, Example, Info, MediaType, OpenAPI, Operation, PathItem, Paths,
    ReferenceOr, Response, Responses, Schema, SchemaKind, Server, StatusCode, Type,
};
use serde::{Deserialize, Serialize};

use crate::models::{
    Endpoint, EndpointConfig, EndpointType, HttpMethod, Project, ResponseVariation,
};

/// Export format options
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ExportFormat {
    Json,
    Yaml,
}

/// Result of an export operation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportResult {
    pub success: bool,
    pub endpoint_count: usize,
    pub warnings: Vec<String>,
}

/// OpenAPI specification exporter
pub struct OpenApiExporter;

impl OpenApiExporter {
    /// Export project endpoints to OpenAPI specification string
    pub fn export(
        project: &Project,
        endpoints: Vec<Endpoint>,
        format: ExportFormat,
    ) -> Result<String, String> {
        // Filter to Mock endpoints only
        let mock_endpoints: Vec<&Endpoint> = endpoints
            .iter()
            .filter(|e| matches!(e.endpoint_type, EndpointType::Mock))
            .collect();

        // Build OpenAPI document
        let spec = Self::build_document(project, &mock_endpoints)?;

        // Validate by serializing and deserializing
        Self::validate(&spec)?;

        // Serialize to requested format
        match format {
            ExportFormat::Json => Self::to_json(&spec),
            ExportFormat::Yaml => Self::to_yaml(&spec),
        }
    }

    /// Build OpenAPI document from project and endpoints
    fn build_document(project: &Project, endpoints: &[&Endpoint]) -> Result<OpenAPI, String> {
        let mut paths = IndexMap::new();

        for endpoint in endpoints {
            let path_item = Self::endpoint_to_path_item(endpoint)?;
            let path = endpoint.path.clone();

            // Merge with existing path if same path has multiple methods
            if let Some(existing) = paths.get_mut(&path) {
                Self::merge_path_items(existing, path_item, &endpoint.method);
            } else {
                paths.insert(path, ReferenceOr::Item(path_item));
            }
        }

        Ok(OpenAPI {
            openapi: "3.0.3".to_string(),
            info: Info {
                title: project.name.clone(),
                description: project.description.clone().filter(|d| !d.is_empty()),
                terms_of_service: None,
                contact: Some(Contact {
                    name: None,
                    url: None,
                    email: None,
                    extensions: Default::default(),
                }),
                license: None,
                version: "1.0.0".to_string(),
                extensions: Default::default(),
            },
            servers: vec![Server {
                url: format!("http://localhost:{}", project.port),
                description: Some("Local development server".to_string()),
                variables: Default::default(),
                extensions: Default::default(),
            }],
            paths: Paths {
                paths,
                extensions: Default::default(),
            },
            components: Some(Components::default()),
            security: None,
            tags: vec![],
            external_docs: None,
            extensions: Default::default(),
        })
    }

    /// Convert a single endpoint to OpenAPI PathItem
    fn endpoint_to_path_item(endpoint: &Endpoint) -> Result<PathItem, String> {
        let operation = Self::create_operation(endpoint)?;
        let mut path_item = PathItem::default();

        match endpoint.method {
            HttpMethod::GET => path_item.get = Some(operation),
            HttpMethod::POST => path_item.post = Some(operation),
            HttpMethod::PUT => path_item.put = Some(operation),
            HttpMethod::PATCH => path_item.patch = Some(operation),
            HttpMethod::DELETE => path_item.delete = Some(operation),
            HttpMethod::OPTIONS => path_item.options = Some(operation),
            HttpMethod::HEAD => path_item.head = Some(operation),
        }

        Ok(path_item)
    }

    /// Create an Operation from endpoint config
    fn create_operation(endpoint: &Endpoint) -> Result<Operation, String> {
        let EndpointConfig::Mock { response } = &endpoint.config else {
            return Err("Expected Mock endpoint config".to_string());
        };

        let mut responses = IndexMap::new();

        // Primary response
        let primary_response = Self::create_response(
            response.status_code,
            &response.body,
            None,
            &response.variations,
        )?;

        responses.insert(
            StatusCode::Code(response.status_code),
            ReferenceOr::Item(primary_response),
        );

        // Add variations with different status codes as separate responses
        if let Some(variations) = &response.variations {
            for variation in variations {
                if variation.status_code != response.status_code {
                    // Different status code - add as separate response
                    if !responses.contains_key(&StatusCode::Code(variation.status_code)) {
                        let var_response = Self::create_response(
                            variation.status_code,
                            &variation.body,
                            Some(&variation.id),
                            &None,
                        )?;
                        responses.insert(
                            StatusCode::Code(variation.status_code),
                            ReferenceOr::Item(var_response),
                        );
                    }
                }
            }
        }

        Ok(Operation {
            tags: vec![],
            summary: Some(endpoint.name.clone()),
            description: None,
            external_docs: None,
            operation_id: endpoint.operation_id.clone(),
            parameters: Self::extract_path_parameters(&endpoint.path),
            request_body: None,
            responses: Responses {
                default: None,
                responses,
                extensions: Default::default(),
            },
            deprecated: false,
            security: None,
            servers: vec![],
            extensions: Default::default(),
            callbacks: Default::default(),
        })
    }

    /// Create a Response object from body and variations
    fn create_response(
        status_code: u16,
        body: &str,
        variation_name: Option<&str>,
        variations: &Option<Vec<ResponseVariation>>,
    ) -> Result<Response, String> {
        let description = match status_code {
            200..=299 => "Successful response",
            400..=499 => "Client error",
            500..=599 => "Server error",
            _ => "Response",
        }
        .to_string();

        let mut content = IndexMap::new();

        // Try to infer schema from body
        let schema = Self::infer_schema(body);
        let example = Self::body_to_example(body);

        // Collect examples from variations with same status code
        let mut examples = IndexMap::new();
        if let Some(example_value) = &example {
            let example_name = variation_name.unwrap_or("default");
            examples.insert(
                example_name.to_string(),
                ReferenceOr::Item(Example {
                    summary: Some(format!("{} response", example_name)),
                    description: None,
                    value: Some(example_value.clone()),
                    external_value: None,
                    extensions: Default::default(),
                }),
            );
        }

        // Add variations as examples
        if let Some(vars) = variations {
            for var in vars {
                if var.status_code == status_code {
                    if let Some(var_example) = Self::body_to_example(&var.body) {
                        examples.insert(
                            var.id.clone(),
                            ReferenceOr::Item(Example {
                                summary: Some(format!("Variation: {}", var.id)),
                                description: None,
                                value: Some(var_example),
                                external_value: None,
                                extensions: Default::default(),
                            }),
                        );
                    }
                }
            }
        }

        let media_type = MediaType {
            schema: schema.map(ReferenceOr::Item),
            example: if examples.len() <= 1 { example } else { None },
            examples: if examples.len() > 1 {
                examples
            } else {
                Default::default()
            },
            encoding: Default::default(),
            extensions: Default::default(),
        };

        content.insert("application/json".to_string(), media_type);

        Ok(Response {
            description,
            headers: Default::default(),
            content,
            links: Default::default(),
            extensions: Default::default(),
        })
    }

    /// Extract path parameters from path string
    fn extract_path_parameters(path: &str) -> Vec<ReferenceOr<openapiv3::Parameter>> {
        let param_re = regex::Regex::new(r"\{(\w+)\}").unwrap();
        let mut params = vec![];

        for cap in param_re.captures_iter(path) {
            if let Some(name) = cap.get(1) {
                params.push(ReferenceOr::Item(openapiv3::Parameter::Path {
                    parameter_data: openapiv3::ParameterData {
                        name: name.as_str().to_string(),
                        description: None,
                        required: true,
                        deprecated: None,
                        format: openapiv3::ParameterSchemaOrContent::Schema(ReferenceOr::Item(
                            Schema {
                                schema_data: Default::default(),
                                schema_kind: SchemaKind::Type(Type::String(Default::default())),
                            },
                        )),
                        example: None,
                        examples: Default::default(),
                        explode: None,
                        extensions: Default::default(),
                    },
                    style: openapiv3::PathStyle::Simple,
                }));
            }
        }

        params
    }

    /// Infer JSON Schema from response body
    fn infer_schema(body: &str) -> Option<Schema> {
        let value: serde_json::Value = serde_json::from_str(body).ok()?;
        Some(Self::value_to_schema(&value))
    }

    /// Convert JSON value to OpenAPI Schema
    fn value_to_schema(value: &serde_json::Value) -> Schema {
        let schema_kind = match value {
            serde_json::Value::Object(map) => {
                let mut properties = IndexMap::new();
                let mut required = vec![];

                for (key, val) in map {
                    properties.insert(
                        key.clone(),
                        ReferenceOr::Item(Box::new(Self::value_to_schema(val))),
                    );
                    required.push(key.clone());
                }

                SchemaKind::Type(Type::Object(openapiv3::ObjectType {
                    properties,
                    required,
                    additional_properties: None,
                    min_properties: None,
                    max_properties: None,
                }))
            }
            serde_json::Value::Array(arr) => {
                let items_schema =
                    arr.first()
                        .map(Self::value_to_schema)
                        .unwrap_or_else(|| Schema {
                            schema_data: Default::default(),
                            schema_kind: SchemaKind::Type(Type::String(Default::default())),
                        });

                SchemaKind::Type(Type::Array(openapiv3::ArrayType {
                    items: Some(ReferenceOr::Item(Box::new(items_schema))),
                    min_items: None,
                    max_items: None,
                    unique_items: false,
                }))
            }
            serde_json::Value::String(_) => SchemaKind::Type(Type::String(Default::default())),
            serde_json::Value::Number(n) => {
                if n.is_i64() {
                    SchemaKind::Type(Type::Integer(Default::default()))
                } else {
                    SchemaKind::Type(Type::Number(Default::default()))
                }
            }
            serde_json::Value::Bool(_) => SchemaKind::Type(Type::Boolean(Default::default())),
            serde_json::Value::Null => {
                // Nullable string for null values
                SchemaKind::Type(Type::String(openapiv3::StringType {
                    enumeration: vec![],
                    min_length: None,
                    max_length: None,
                    pattern: None,
                    format: Default::default(),
                }))
            }
        };

        Schema {
            schema_data: Default::default(),
            schema_kind,
        }
    }

    /// Convert body string to example Value
    fn body_to_example(body: &str) -> Option<serde_json::Value> {
        serde_json::from_str(body).ok()
    }

    /// Merge a new path item's operation into an existing path item
    fn merge_path_items(existing: &mut ReferenceOr<PathItem>, new: PathItem, method: &HttpMethod) {
        if let ReferenceOr::Item(ref mut existing_item) = existing {
            match method {
                HttpMethod::GET => existing_item.get = new.get,
                HttpMethod::POST => existing_item.post = new.post,
                HttpMethod::PUT => existing_item.put = new.put,
                HttpMethod::PATCH => existing_item.patch = new.patch,
                HttpMethod::DELETE => existing_item.delete = new.delete,
                HttpMethod::OPTIONS => existing_item.options = new.options,
                HttpMethod::HEAD => existing_item.head = new.head,
            }
        }
    }

    /// Validate the generated spec by round-tripping through serialization
    fn validate(spec: &OpenAPI) -> Result<(), String> {
        // Serialize to JSON
        let json =
            serde_json::to_string(spec).map_err(|e| format!("Failed to serialize spec: {}", e))?;

        // Parse it back to ensure it's valid
        let _: OpenAPI =
            serde_json::from_str(&json).map_err(|e| format!("Generated spec is invalid: {}", e))?;

        Ok(())
    }

    /// Serialize spec to JSON
    fn to_json(spec: &OpenAPI) -> Result<String, String> {
        serde_json::to_string_pretty(spec)
            .map_err(|e| format!("Failed to serialize to JSON: {}", e))
    }

    /// Serialize spec to YAML
    fn to_yaml(spec: &OpenAPI) -> Result<String, String> {
        serde_yml::to_string(spec).map_err(|e| format!("Failed to serialize to YAML: {}", e))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{EndpointConfig, ResponseConfig, ResponseType};
    use std::collections::HashMap;

    fn create_test_project() -> Project {
        Project {
            id: "test-project-id".to_string(),
            name: "Test API".to_string(),
            description: Some("A test API for unit tests".to_string()),
            port: 3001,
            path: "".to_string(),
            is_running: false,
            archived: false,
            settings: Default::default(),
            default_environment_id: None,
            created_at: "2026-01-19T00:00:00Z".to_string(),
            updated_at: "2026-01-19T00:00:00Z".to_string(),
        }
    }

    fn create_test_endpoint(method: HttpMethod, path: &str, body: &str) -> Endpoint {
        Endpoint {
            id: "test-endpoint-id".to_string(),
            project_id: "test-project-id".to_string(),
            endpoint_type: EndpointType::Mock,
            name: format!("{:?} {}", method, path),
            path: path.to_string(),
            method,
            enabled: true,
            config: EndpointConfig::Mock {
                response: ResponseConfig {
                    response_type: ResponseType::Static,
                    status_code: 200,
                    headers: HashMap::new(),
                    body: body.to_string(),
                    delay: None,
                    variations: None,
                    strict_templates: true,
                    callbacks: None,
                },
            },
            operation_id: None,
            created_at: "2026-01-19T00:00:00Z".to_string(),
            updated_at: "2026-01-19T00:00:00Z".to_string(),
        }
    }

    #[test]
    fn test_export_empty_project() {
        let project = create_test_project();
        let result = OpenApiExporter::export(&project, vec![], ExportFormat::Json);

        assert!(result.is_ok());
        let json = result.unwrap();
        // serde_json pretty print uses spaces, so check for the version with spaces
        assert!(json.contains("\"openapi\": \"3.0.3\"") || json.contains("\"openapi\":\"3.0.3\""));
        assert!(
            json.contains("\"title\": \"Test API\"") || json.contains("\"title\":\"Test API\"")
        );
    }

    #[test]
    fn test_export_with_endpoint() {
        let project = create_test_project();
        let endpoint = create_test_endpoint(
            HttpMethod::GET,
            "/users/{id}",
            r#"{"id": 1, "name": "John"}"#,
        );

        let result = OpenApiExporter::export(&project, vec![endpoint], ExportFormat::Json);

        assert!(result.is_ok());
        let json = result.unwrap();
        assert!(json.contains("/users/{id}"));
        assert!(json.contains("\"get\""));
    }

    #[test]
    fn test_export_yaml_format() {
        let project = create_test_project();
        let result = OpenApiExporter::export(&project, vec![], ExportFormat::Yaml);

        assert!(result.is_ok());
        let yaml = result.unwrap();
        // YAML can format the version in different ways
        assert!(yaml.contains("openapi:") && yaml.contains("3.0.3"));
    }

    #[test]
    fn test_infer_schema_object() {
        let body = r#"{"name": "John", "age": 30}"#;
        let schema = OpenApiExporter::infer_schema(body);

        assert!(schema.is_some());
        let schema = schema.unwrap();
        match schema.schema_kind {
            SchemaKind::Type(Type::Object(obj)) => {
                assert!(obj.properties.contains_key("name"));
                assert!(obj.properties.contains_key("age"));
            }
            _ => panic!("Expected object schema"),
        }
    }

    #[test]
    fn test_infer_schema_array() {
        let body = r#"[{"id": 1}, {"id": 2}]"#;
        let schema = OpenApiExporter::infer_schema(body);

        assert!(schema.is_some());
        let schema = schema.unwrap();
        match schema.schema_kind {
            SchemaKind::Type(Type::Array(_)) => {}
            _ => panic!("Expected array schema"),
        }
    }

    #[test]
    fn test_infer_schema_invalid_json() {
        let body = "not valid json";
        let schema = OpenApiExporter::infer_schema(body);
        assert!(schema.is_none());
    }

    #[test]
    fn test_extract_path_parameters() {
        let params = OpenApiExporter::extract_path_parameters("/users/{userId}/posts/{postId}");
        assert_eq!(params.len(), 2);
    }

    #[test]
    fn test_extract_path_parameters_none() {
        let params = OpenApiExporter::extract_path_parameters("/users");
        assert!(params.is_empty());
    }

    #[test]
    fn test_filters_non_mock_endpoints() {
        let project = create_test_project();
        let mut endpoint = create_test_endpoint(HttpMethod::GET, "/test", "{}");
        endpoint.endpoint_type = EndpointType::Webhook;

        let result = OpenApiExporter::export(&project, vec![endpoint], ExportFormat::Json);

        assert!(result.is_ok());
        let json = result.unwrap();
        // Should not contain the path since webhook was filtered out
        assert!(!json.contains("/test"));
    }

    #[test]
    fn test_roundtrip_json() {
        let project = create_test_project();
        let endpoint = create_test_endpoint(
            HttpMethod::GET,
            "/users/{id}",
            r#"{"id": 1, "name": "John"}"#,
        );

        let json = OpenApiExporter::export(&project, vec![endpoint], ExportFormat::Json).unwrap();

        // Parse it back
        let parsed: OpenAPI = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed.info.title, "Test API");
    }

    #[test]
    fn test_endpoint_with_variations() {
        let project = create_test_project();
        let mut endpoint = create_test_endpoint(HttpMethod::GET, "/users/{id}", r#"{"id": 1}"#);

        // Add variations
        if let EndpointConfig::Mock { ref mut response } = endpoint.config {
            response.variations = Some(vec![
                ResponseVariation {
                    id: "not-found".to_string(),
                    status_code: 404,
                    headers: HashMap::new(),
                    body: r#"{"error": "Not found"}"#.to_string(),
                    delay: None,
                    weight: None,
                    condition: None,
                    callbacks: None,
                },
                ResponseVariation {
                    id: "alternate".to_string(),
                    status_code: 200,
                    headers: HashMap::new(),
                    body: r#"{"id": 2}"#.to_string(),
                    delay: None,
                    weight: Some(50),
                    condition: None,
                    callbacks: None,
                },
            ]);
        }

        let json = OpenApiExporter::export(&project, vec![endpoint], ExportFormat::Json).unwrap();

        // Should have both 200 and 404 responses
        assert!(json.contains("\"200\""));
        assert!(json.contains("\"404\""));
        // Should have examples
        assert!(json.contains("examples") || json.contains("example"));
    }
}
