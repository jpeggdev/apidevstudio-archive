//! Variable mapping and substitution for Postman collections

use lazy_static::lazy_static;
use regex::Regex;
use std::collections::HashMap;

lazy_static! {
    /// Maps Postman dynamic variables to API Dev Studio template helpers
    pub static ref POSTMAN_DYNAMIC_MAP: HashMap<&'static str, &'static str> = {
        let mut m = HashMap::new();
        // Identity
        m.insert("$guid", "{{uuid}}");
        m.insert("$randomUUID", "{{uuid}}");
        // Names
        m.insert("$randomFirstName", "{{firstName}}");
        m.insert("$randomLastName", "{{lastName}}");
        m.insert("$randomFullName", "{{name}}");
        m.insert("$randomUserName", "{{username}}");
        // Contact
        m.insert("$randomEmail", "{{email}}");
        m.insert("$randomPhoneNumber", "{{phone}}");
        // Numbers
        m.insert("$randomInt", "{{integer min=1 max=1000}}");
        m.insert("$randomBoolean", "{{boolean}}");
        // Date/Time
        m.insert("$timestamp", "{{timestamp}}");
        m.insert("$isoTimestamp", "{{dateISO}}");
        // Internet
        m.insert("$randomUrl", "{{url}}");
        m.insert("$randomIP", "{{ipv4}}");
        // Text
        m.insert("$randomLoremWord", "{{word}}");
        m.insert("$randomLoremSentence", "{{sentence}}");
        m.insert("$randomLoremParagraph", "{{paragraph}}");
        // Company
        m.insert("$randomCompanyName", "{{company}}");
        m.insert("$randomJobTitle", "{{jobTitle}}");
        // Address
        m.insert("$randomCity", "{{city}}");
        m.insert("$randomCountry", "{{country}}");
        m.insert("$randomStreetAddress", "{{streetAddress}}");
        m.insert("$randomZipCode", "{{zipCode}}");
        // Color
        m.insert("$randomColor", "{{color}}");
        m.insert("$randomHexColor", "{{hexColor}}");
        // File
        m.insert("$randomFileName", "{{fileName}}");
        m.insert("$randomFileExt", "{{fileExtension}}");
        m
    };

    static ref VAR_PATTERN: Regex = Regex::new(r"\{\{([^}]+)\}\}").unwrap();
}

/// Result of variable substitution
#[derive(Debug, Clone)]
pub struct SubstitutionResult {
    pub text: String,
    pub warnings: Vec<String>,
}

/// Substitutes Postman variables in a string
///
/// - Dynamic variables (e.g., `{{$randomEmail}}`) are mapped to template helpers
/// - Static variables are replaced with their values from the collection
/// - Unknown variables are kept as-is with a warning
pub fn substitute_variables(
    text: &str,
    collection_vars: &HashMap<String, String>,
) -> SubstitutionResult {
    let mut result = text.to_string();
    let mut warnings = Vec::new();

    // Find all {{varName}} patterns
    let matches: Vec<_> = VAR_PATTERN
        .captures_iter(text)
        .map(|cap| (cap.get(0).unwrap().as_str().to_string(), cap[1].to_string()))
        .collect();

    for (full_match, var_name) in matches {
        let replacement = if var_name.starts_with('$') {
            // Dynamic variable - check our mapping
            if let Some(mapped) = POSTMAN_DYNAMIC_MAP.get(var_name.as_str()) {
                mapped.to_string()
            } else {
                warnings.push(format!("Unknown dynamic variable: {{{{{}}}}}", var_name));
                full_match.clone() // Keep as-is
            }
        } else if let Some(value) = collection_vars.get(&var_name) {
            // Static variable - substitute with value
            value.clone()
        } else {
            // Unknown variable - keep as-is with warning
            warnings.push(format!("Unknown variable: {{{{{}}}}}", var_name));
            full_match.clone()
        };

        result = result.replace(&full_match, &replacement);
    }

    SubstitutionResult {
        text: result,
        warnings,
    }
}

/// Extracts collection variables into a HashMap
pub fn extract_collection_variables(
    variables: &[super::types::PostmanVariable],
) -> HashMap<String, String> {
    variables
        .iter()
        .filter(|v| !v.disabled)
        .filter_map(|v| v.value.as_ref().map(|val| (v.key.clone(), val.clone())))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_substitute_dynamic_variable() {
        let vars = HashMap::new();
        let result = substitute_variables("{{$randomEmail}}", &vars);
        assert_eq!(result.text, "{{email}}");
        assert!(result.warnings.is_empty());
    }

    #[test]
    fn test_substitute_static_variable() {
        let mut vars = HashMap::new();
        vars.insert("baseUrl".to_string(), "https://api.example.com".to_string());
        let result = substitute_variables("{{baseUrl}}/users", &vars);
        assert_eq!(result.text, "https://api.example.com/users");
        assert!(result.warnings.is_empty());
    }

    #[test]
    fn test_substitute_unknown_variable() {
        let vars = HashMap::new();
        let result = substitute_variables("{{customVar}}", &vars);
        assert_eq!(result.text, "{{customVar}}");
        assert_eq!(result.warnings.len(), 1);
        assert!(result.warnings[0].contains("customVar"));
    }

    #[test]
    fn test_substitute_mixed() {
        let mut vars = HashMap::new();
        vars.insert("baseUrl".to_string(), "https://api.example.com".to_string());
        let result = substitute_variables("{{baseUrl}}/users/{{$guid}}", &vars);
        assert_eq!(result.text, "https://api.example.com/users/{{uuid}}");
        assert!(result.warnings.is_empty());
    }
}
