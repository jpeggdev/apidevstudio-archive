use openapiv3::{Components, Example, PathItem, ReferenceOr, Response, Schema};

/// Resolves `$ref` references against the spec's `#/components/` section.
///
/// Only resolves one level deep (no recursive ref chasing) to keep it simple
/// and avoid cycles.
pub struct RefResolver<'a> {
    components: Option<&'a Components>,
}

impl<'a> RefResolver<'a> {
    pub fn new(components: Option<&'a Components>) -> Self {
        Self { components }
    }

    /// Resolve a `ReferenceOr<Response>` to a concrete `&Response`.
    ///
    /// For `$ref: "#/components/responses/NotFound"`, looks up "NotFound" in
    /// `components.responses`.
    pub fn resolve_response(&self, ref_or: &'a ReferenceOr<Response>) -> Option<&'a Response> {
        match ref_or {
            ReferenceOr::Item(item) => Some(item),
            ReferenceOr::Reference { reference } => {
                let name = reference.strip_prefix("#/components/responses/")?;
                let components = self.components?;
                match components.responses.get(name)? {
                    ReferenceOr::Item(item) => Some(item),
                    ReferenceOr::Reference { .. } => None,
                }
            }
        }
    }

    /// Resolve a `ReferenceOr<Schema>` to a concrete `&Schema`.
    pub fn resolve_schema(&self, ref_or: &'a ReferenceOr<Schema>) -> Option<&'a Schema> {
        match ref_or {
            ReferenceOr::Item(item) => Some(item),
            ReferenceOr::Reference { reference } => {
                let name = reference.strip_prefix("#/components/schemas/")?;
                let components = self.components?;
                match components.schemas.get(name)? {
                    ReferenceOr::Item(item) => Some(item),
                    ReferenceOr::Reference { .. } => None,
                }
            }
        }
    }

    /// Resolve a `ReferenceOr<Example>` to a concrete `&Example`.
    pub fn resolve_example(&self, ref_or: &'a ReferenceOr<Example>) -> Option<&'a Example> {
        match ref_or {
            ReferenceOr::Item(item) => Some(item),
            ReferenceOr::Reference { reference } => {
                let name = reference.strip_prefix("#/components/examples/")?;
                let components = self.components?;
                match components.examples.get(name)? {
                    ReferenceOr::Item(item) => Some(item),
                    ReferenceOr::Reference { .. } => None,
                }
            }
        }
    }

    /// Resolve a `ReferenceOr<PathItem>` to a concrete `&PathItem`.
    ///
    /// Note: The `openapiv3` crate (v2.x) does not expose a `path_items` map
    /// on `Components`, so `$ref` path items cannot be resolved via components.
    /// Only inline `Item` variants are returned; references return `None`.
    pub fn resolve_path_item(&self, ref_or: &'a ReferenceOr<PathItem>) -> Option<&'a PathItem> {
        match ref_or {
            ReferenceOr::Item(item) => Some(item),
            ReferenceOr::Reference { .. } => None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use indexmap::IndexMap;
    use openapiv3::*;

    fn make_components_with_response() -> Components {
        let mut responses = IndexMap::new();
        responses.insert(
            "NotFound".to_string(),
            ReferenceOr::Item(Response {
                description: "Resource not found".to_string(),
                ..Default::default()
            }),
        );

        Components {
            responses,
            ..Default::default()
        }
    }

    fn make_components_with_schema() -> Components {
        let mut schemas = IndexMap::new();
        schemas.insert(
            "User".to_string(),
            ReferenceOr::Item(Schema {
                schema_data: Default::default(),
                schema_kind: SchemaKind::Type(Type::Object(ObjectType::default())),
            }),
        );

        Components {
            schemas,
            ..Default::default()
        }
    }

    #[test]
    fn resolves_direct_response() {
        let response = Response {
            description: "OK".to_string(),
            ..Default::default()
        };
        let ref_or = ReferenceOr::Item(response);
        let resolver = RefResolver::new(None);
        let resolved = resolver.resolve_response(&ref_or);
        assert!(resolved.is_some());
        assert_eq!(resolved.unwrap().description, "OK");
    }

    #[test]
    fn resolves_response_reference() {
        let components = make_components_with_response();
        let resolver = RefResolver::new(Some(&components));

        let ref_or = ReferenceOr::Reference {
            reference: "#/components/responses/NotFound".to_string(),
        };
        let resolved = resolver.resolve_response(&ref_or);
        assert!(resolved.is_some());
        assert_eq!(resolved.unwrap().description, "Resource not found");
    }

    #[test]
    fn returns_none_for_missing_response() {
        let components = make_components_with_response();
        let resolver = RefResolver::new(Some(&components));

        let ref_or: ReferenceOr<Response> = ReferenceOr::Reference {
            reference: "#/components/responses/ServerError".to_string(),
        };
        assert!(resolver.resolve_response(&ref_or).is_none());
    }

    #[test]
    fn returns_none_for_wrong_prefix() {
        let components = make_components_with_response();
        let resolver = RefResolver::new(Some(&components));

        let ref_or: ReferenceOr<Response> = ReferenceOr::Reference {
            reference: "#/wrong/path/NotFound".to_string(),
        };
        assert!(resolver.resolve_response(&ref_or).is_none());
    }

    #[test]
    fn returns_none_without_components() {
        let resolver = RefResolver::new(None);
        let ref_or: ReferenceOr<Response> = ReferenceOr::Reference {
            reference: "#/components/responses/NotFound".to_string(),
        };
        assert!(resolver.resolve_response(&ref_or).is_none());
    }

    #[test]
    fn resolves_schema_reference() {
        let components = make_components_with_schema();
        let resolver = RefResolver::new(Some(&components));

        let ref_or: ReferenceOr<Schema> = ReferenceOr::Reference {
            reference: "#/components/schemas/User".to_string(),
        };
        assert!(resolver.resolve_schema(&ref_or).is_some());
    }

    #[test]
    fn resolves_direct_schema() {
        let resolver = RefResolver::new(None);
        let schema = Schema {
            schema_data: Default::default(),
            schema_kind: SchemaKind::Type(Type::String(StringType::default())),
        };
        let ref_or = ReferenceOr::Item(schema);
        assert!(resolver.resolve_schema(&ref_or).is_some());
    }
}
