use chrono::{DateTime, Duration, Utc};
use fake::faker::address::en::*;
use fake::faker::internet::en::*;
use fake::faker::lorem::en::*;
use fake::faker::name::en::*;
use fake::faker::phone_number::en::*;
use fake::{Fake, Faker};
use rand::seq::IteratorRandom;
use serde_json::{json, Value};
use std::collections::HashMap;

pub fn generate_mock_body(schema: Option<&Value>, example: Option<&str>) -> Result<String, String> {
    // If example exists, use it
    if let Some(ex) = example {
        return Ok(ex.to_string());
    }

    // Otherwise generate from schema
    if let Some(schema_val) = schema {
        let mut generated = generate_from_schema(schema_val, 0)?;

        // Post-process to fix date pairs
        post_process_dates(&mut generated);

        return serde_json::to_string_pretty(&generated)
            .map_err(|e| format!("Failed to serialize: {}", e));
    }

    // No schema or example, return empty object
    Ok("{}".to_string())
}

fn generate_from_schema(schema: &Value, depth: usize) -> Result<Value, String> {
    // Prevent infinite recursion
    if depth > 5 {
        return Ok(json!({}));
    }

    let schema_type = schema
        .get("type")
        .and_then(|t| t.as_str())
        .unwrap_or("object");

    match schema_type {
        "object" => generate_object(schema, depth),
        "array" => generate_array(schema, depth),
        "string" => Ok(json!(generate_string(schema))),
        "integer" | "number" => Ok(json!(generate_number(schema))),
        "boolean" => Ok(json!(Faker.fake::<bool>())),
        _ => Ok(json!(null)),
    }
}

fn generate_object(schema: &Value, depth: usize) -> Result<Value, String> {
    let mut obj = HashMap::new();

    if let Some(properties) = schema.get("properties").and_then(|p| p.as_object()) {
        for (key, prop_schema) in properties {
            let value = generate_from_field_name(key, prop_schema, depth)?;
            obj.insert(key.clone(), value);
        }
    }

    Ok(json!(obj))
}

fn generate_array(schema: &Value, depth: usize) -> Result<Value, String> {
    let item_schema = schema
        .get("items")
        .ok_or_else(|| "Array schema missing items".to_string())?;

    // Generate 2-5 items
    let count: usize = (2..=5).fake();
    let mut items = Vec::new();

    for _ in 0..count {
        items.push(generate_from_schema(item_schema, depth + 1)?);
    }

    Ok(json!(items))
}

fn generate_from_field_name(
    field_name: &str,
    schema: &Value,
    depth: usize,
) -> Result<Value, String> {
    let lower = field_name.to_lowercase();

    // Check if it's an enum first
    if let Some(enum_values) = schema.get("enum").and_then(|e| e.as_array()) {
        if let Some(val) = enum_values.iter().choose(&mut rand::thread_rng()) {
            return Ok(val.clone());
        }
    }

    // Smart field name detection
    if lower.contains("email") {
        return Ok(json!(SafeEmail().fake::<String>()));
    }
    if lower.contains("phone") || lower.contains("mobile") {
        return Ok(json!(PhoneNumber().fake::<String>()));
    }
    if lower.contains("name") || lower.contains("username") {
        return Ok(json!(Name().fake::<String>()));
    }
    if lower.contains("id") || lower.contains("uuid") {
        return Ok(json!(uuid::Uuid::new_v4().to_string()));
    }
    if lower.contains("url") || lower.contains("link") || lower.contains("website") {
        return Ok(json!(format!(
            "https://example.com/{}",
            (100..999).fake::<u32>()
        )));
    }
    if lower.contains("address") || lower.contains("street") {
        return Ok(json!(StreetName().fake::<String>()));
    }
    if lower.contains("city") {
        return Ok(json!(CityName().fake::<String>()));
    }
    if lower.contains("country") {
        return Ok(json!(CountryName().fake::<String>()));
    }
    if lower.contains("description") || lower.contains("bio") || lower.contains("summary") {
        return Ok(json!(Sentence(5..15).fake::<String>()));
    }
    if lower.contains("price") || lower.contains("amount") || lower.contains("cost") {
        let price: f64 = (1.0..1000.0).fake();
        return Ok(json!((price * 100.0).round() / 100.0)); // 2 decimals
    }

    // Date handling
    if lower.contains("date") || lower.contains("time") || lower.contains("timestamp") {
        return Ok(json!(generate_date_for_field(&lower)));
    }

    // Fall back to schema type
    generate_from_schema(schema, depth)
}

fn generate_string(schema: &Value) -> String {
    // Check for enum
    if let Some(enum_vals) = schema.get("enum").and_then(|e| e.as_array()) {
        if let Some(val) = enum_vals.iter().choose(&mut rand::thread_rng()) {
            return val.as_str().unwrap_or("value").to_string();
        }
    }

    // Check for pattern/format
    if let Some(format) = schema.get("format").and_then(|f| f.as_str()) {
        return match format {
            "email" => SafeEmail().fake(),
            "uri" | "url" => format!("https://example.com/{}", (100..999).fake::<u32>()),
            "uuid" => uuid::Uuid::new_v4().to_string(),
            "date" => "2026-01-15".to_string(),
            "date-time" => "2026-01-15T10:00:00Z".to_string(),
            _ => Word().fake(),
        };
    }

    // Default string
    Word().fake()
}

fn generate_number(schema: &Value) -> f64 {
    let min = schema
        .get("minimum")
        .and_then(|m| m.as_f64())
        .unwrap_or(0.0);
    let max = schema
        .get("maximum")
        .and_then(|m| m.as_f64())
        .unwrap_or(1000.0);

    (min..max).fake()
}

fn generate_date_for_field(field_name: &str) -> String {
    use rand::Rng;
    let mut rng = rand::thread_rng();

    // Created dates - always in past
    if field_name.contains("created") {
        let days_ago = rng.gen_range(1..365);
        let date = Utc::now() - Duration::days(days_ago);
        return date.to_rfc3339();
    }

    // Updated dates - recent past
    if field_name.contains("updated") {
        let days_ago = rng.gen_range(1..30);
        let date = Utc::now() - Duration::days(days_ago);
        return date.to_rfc3339();
    }

    // Expires/deadline - future
    if field_name.contains("expire") || field_name.contains("deadline") {
        let days_ahead = rng.gen_range(1..365);
        let date = Utc::now() + Duration::days(days_ahead);
        return date.to_rfc3339();
    }

    // Start dates - mix of past and future (60/40)
    if field_name.contains("start") {
        if rng.gen_bool(0.6) {
            // Past
            let days_ago = rng.gen_range(1..90);
            let date = Utc::now() - Duration::days(days_ago);
            date.to_rfc3339()
        } else {
            // Future
            let days_ahead = rng.gen_range(1..60);
            let date = Utc::now() + Duration::days(days_ahead);
            date.to_rfc3339()
        }
    } else {
        // Default: 70% past, 30% future
        if rng.gen_bool(0.7) {
            let days_ago = rng.gen_range(1..90);
            let date = Utc::now() - Duration::days(days_ago);
            date.to_rfc3339()
        } else {
            let days_ahead = rng.gen_range(1..60);
            let date = Utc::now() + Duration::days(days_ahead);
            date.to_rfc3339()
        }
    }
}

pub fn post_process_dates(obj: &mut Value) {
    use rand::Rng;

    if let Some(map) = obj.as_object_mut() {
        let mut start_date: Option<DateTime<Utc>> = None;
        let mut start_key: Option<String> = None;

        // Find start date
        for (key, _) in map.iter() {
            let lower = key.to_lowercase();
            if lower.contains("start") && (lower.contains("date") || lower.contains("time")) {
                if let Some(date_str) = map.get(key).and_then(|v| v.as_str()) {
                    if let Ok(date) = DateTime::parse_from_rfc3339(date_str) {
                        start_date = Some(date.with_timezone(&Utc));
                        start_key = Some(key.clone());
                        break;
                    }
                }
            }
        }

        // If start date found, adjust end date to be after it
        if let (Some(start), Some(_start_k)) = (start_date, start_key) {
            for (key, value) in map.iter_mut() {
                let lower = key.to_lowercase();
                if lower.contains("end") && (lower.contains("date") || lower.contains("time")) {
                    // Generate end date 1-30 days after start
                    let days_after = rand::thread_rng().gen_range(1..=30);
                    let end_date = start + Duration::days(days_after);
                    *value = json!(end_date.to_rfc3339());
                }
            }
        }

        // Recursively process nested objects
        for (_, value) in map.iter_mut() {
            post_process_dates(value);
        }
    } else if let Some(arr) = obj.as_array_mut() {
        for item in arr {
            post_process_dates(item);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    mod generate_mock_body_tests {
        use super::*;

        #[test]
        fn test_uses_example_when_provided() {
            let example = r#"{"id": 123, "name": "Test"}"#;
            let result = generate_mock_body(None, Some(example)).unwrap();
            assert_eq!(result, example);
        }

        #[test]
        fn test_returns_empty_object_when_no_schema_or_example() {
            let result = generate_mock_body(None, None).unwrap();
            assert_eq!(result, "{}");
        }

        #[test]
        fn test_generates_from_schema() {
            let schema = json!({
                "type": "object",
                "properties": {
                    "name": { "type": "string" }
                }
            });

            let result = generate_mock_body(Some(&schema), None).unwrap();
            let parsed: Value = serde_json::from_str(&result).unwrap();

            assert!(parsed.get("name").is_some());
            assert!(parsed.get("name").unwrap().is_string());
        }

        #[test]
        fn test_example_takes_priority_over_schema() {
            let schema = json!({
                "type": "object",
                "properties": {
                    "id": { "type": "integer" }
                }
            });
            let example = r#"{"custom": "value"}"#;

            let result = generate_mock_body(Some(&schema), Some(example)).unwrap();
            assert_eq!(result, example);
        }
    }

    mod generate_from_schema_tests {
        use super::*;

        #[test]
        fn test_string_type() {
            let schema = json!({ "type": "string" });
            let result = generate_from_schema(&schema, 0).unwrap();
            assert!(result.is_string());
        }

        #[test]
        fn test_integer_type() {
            let schema = json!({ "type": "integer" });
            let result = generate_from_schema(&schema, 0).unwrap();
            assert!(result.is_number());
        }

        #[test]
        fn test_number_type() {
            let schema = json!({ "type": "number" });
            let result = generate_from_schema(&schema, 0).unwrap();
            assert!(result.is_number());
        }

        #[test]
        fn test_boolean_type() {
            let schema = json!({ "type": "boolean" });
            let result = generate_from_schema(&schema, 0).unwrap();
            assert!(result.is_boolean());
        }

        #[test]
        fn test_object_type() {
            let schema = json!({
                "type": "object",
                "properties": {
                    "id": { "type": "integer" },
                    "name": { "type": "string" }
                }
            });
            let result = generate_from_schema(&schema, 0).unwrap();

            assert!(result.is_object());
            assert!(result.get("id").is_some());
            assert!(result.get("name").is_some());
        }

        #[test]
        fn test_array_type() {
            let schema = json!({
                "type": "array",
                "items": { "type": "string" }
            });
            let result = generate_from_schema(&schema, 0).unwrap();

            assert!(result.is_array());
            let arr = result.as_array().unwrap();
            assert!(!arr.is_empty());
            for item in arr {
                assert!(item.is_string());
            }
        }

        #[test]
        fn test_depth_limit() {
            // Create a deeply nested schema
            let schema = json!({
                "type": "object",
                "properties": {
                    "nested": {
                        "type": "object",
                        "properties": {
                            "deep": { "type": "string" }
                        }
                    }
                }
            });

            // Should not crash due to infinite recursion
            let result = generate_from_schema(&schema, 5).unwrap();
            assert!(result.is_object());
        }

        #[test]
        fn test_default_type_is_object() {
            let schema = json!({});
            let result = generate_from_schema(&schema, 0).unwrap();
            assert!(result.is_object());
        }
    }

    mod generate_string_tests {
        use super::*;

        #[test]
        fn test_enum_values() {
            let schema = json!({
                "type": "string",
                "enum": ["active", "inactive", "pending"]
            });

            let result = generate_string(&schema);
            assert!(["active", "inactive", "pending"].contains(&result.as_str()));
        }

        #[test]
        fn test_email_format() {
            let schema = json!({
                "type": "string",
                "format": "email"
            });

            let result = generate_string(&schema);
            assert!(result.contains('@'));
        }

        #[test]
        fn test_uri_format() {
            let schema = json!({
                "type": "string",
                "format": "uri"
            });

            let result = generate_string(&schema);
            assert!(result.starts_with("https://"));
        }

        #[test]
        fn test_uuid_format() {
            let schema = json!({
                "type": "string",
                "format": "uuid"
            });

            let result = generate_string(&schema);
            assert_eq!(result.len(), 36); // UUID format
            assert!(result.contains('-'));
        }

        #[test]
        fn test_date_format() {
            let schema = json!({
                "type": "string",
                "format": "date"
            });

            let result = generate_string(&schema);
            assert!(result.contains('-'));
            assert_eq!(result.len(), 10); // YYYY-MM-DD
        }

        #[test]
        fn test_datetime_format() {
            let schema = json!({
                "type": "string",
                "format": "date-time"
            });

            let result = generate_string(&schema);
            assert!(result.contains('T'));
            assert!(result.contains('Z'));
        }
    }

    mod generate_number_tests {
        use super::*;

        #[test]
        fn test_default_range() {
            let schema = json!({ "type": "number" });
            let result = generate_number(&schema);
            assert!(result >= 0.0 && result <= 1000.0);
        }

        #[test]
        fn test_with_minimum() {
            let schema = json!({
                "type": "number",
                "minimum": 100
            });

            let result = generate_number(&schema);
            assert!(result >= 100.0);
        }

        #[test]
        fn test_with_maximum() {
            let schema = json!({
                "type": "number",
                "maximum": 50
            });

            let result = generate_number(&schema);
            assert!(result <= 50.0);
        }

        #[test]
        fn test_with_min_and_max() {
            let schema = json!({
                "type": "number",
                "minimum": 10,
                "maximum": 20
            });

            let result = generate_number(&schema);
            assert!(result >= 10.0 && result <= 20.0);
        }
    }

    mod field_name_detection_tests {
        use super::*;

        #[test]
        fn test_email_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("email", &schema, 0).unwrap();

            let email = result.as_str().unwrap();
            assert!(email.contains('@'));
        }

        #[test]
        fn test_phone_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("phone", &schema, 0).unwrap();

            assert!(result.is_string());
        }

        #[test]
        fn test_mobile_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("mobileNumber", &schema, 0).unwrap();

            assert!(result.is_string());
        }

        #[test]
        fn test_name_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("name", &schema, 0).unwrap();

            assert!(result.is_string());
            assert!(!result.as_str().unwrap().is_empty());
        }

        #[test]
        fn test_username_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("username", &schema, 0).unwrap();

            assert!(result.is_string());
        }

        #[test]
        fn test_id_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("id", &schema, 0).unwrap();

            let id = result.as_str().unwrap();
            assert!(id.contains('-')); // UUID format
        }

        #[test]
        fn test_uuid_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("userId", &schema, 0).unwrap();

            let uuid = result.as_str().unwrap();
            assert!(uuid.contains('-'));
        }

        #[test]
        fn test_url_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("websiteUrl", &schema, 0).unwrap();

            let url = result.as_str().unwrap();
            assert!(url.starts_with("https://"));
        }

        #[test]
        fn test_city_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("city", &schema, 0).unwrap();

            assert!(result.is_string());
        }

        #[test]
        fn test_country_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("country", &schema, 0).unwrap();

            assert!(result.is_string());
        }

        #[test]
        fn test_description_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("description", &schema, 0).unwrap();

            let desc = result.as_str().unwrap();
            assert!(desc.len() > 10); // Should be a sentence
        }

        #[test]
        fn test_price_field() {
            let schema = json!({ "type": "number" });
            let result = generate_from_field_name("price", &schema, 0).unwrap();

            assert!(result.is_number());
            // Should have at most 2 decimal places
            let price = result.as_f64().unwrap();
            let rounded = (price * 100.0).round() / 100.0;
            assert_eq!(price, rounded);
        }

        #[test]
        fn test_date_field() {
            let schema = json!({ "type": "string" });
            let result = generate_from_field_name("created_date", &schema, 0).unwrap();

            let date = result.as_str().unwrap();
            assert!(date.contains('T') || date.contains('-')); // ISO format
        }

        #[test]
        fn test_enum_takes_priority() {
            let schema = json!({
                "type": "string",
                "enum": ["custom_value"]
            });
            let result = generate_from_field_name("email", &schema, 0).unwrap();

            // Enum should take priority over field name detection
            assert_eq!(result.as_str().unwrap(), "custom_value");
        }
    }

    mod post_process_dates_tests {
        use super::*;

        #[test]
        fn test_adjusts_end_date_after_start_date() {
            // Create a value with start and end dates
            let start = Utc::now().to_rfc3339();
            let mut obj = json!({
                "startDate": start,
                "endDate": "2020-01-01T00:00:00Z" // In past, before start
            });

            post_process_dates(&mut obj);

            let start_date =
                DateTime::parse_from_rfc3339(obj["startDate"].as_str().unwrap()).unwrap();
            let end_date = DateTime::parse_from_rfc3339(obj["endDate"].as_str().unwrap()).unwrap();

            // End date should be after start date
            assert!(end_date > start_date);
        }

        #[test]
        fn test_processes_nested_objects() {
            let start = Utc::now().to_rfc3339();
            let mut obj = json!({
                "event": {
                    "startTime": start,
                    "endTime": "2020-01-01T00:00:00Z"
                }
            });

            post_process_dates(&mut obj);

            let event = obj["event"].as_object().unwrap();
            let start_time =
                DateTime::parse_from_rfc3339(event["startTime"].as_str().unwrap()).unwrap();
            let end_time =
                DateTime::parse_from_rfc3339(event["endTime"].as_str().unwrap()).unwrap();

            assert!(end_time > start_time);
        }

        #[test]
        fn test_processes_arrays() {
            let start = Utc::now().to_rfc3339();
            let mut obj = json!([
                {
                    "startDate": start,
                    "endDate": "2020-01-01T00:00:00Z"
                }
            ]);

            post_process_dates(&mut obj);

            let arr = obj.as_array().unwrap();
            let start_date =
                DateTime::parse_from_rfc3339(arr[0]["startDate"].as_str().unwrap()).unwrap();
            let end_date =
                DateTime::parse_from_rfc3339(arr[0]["endDate"].as_str().unwrap()).unwrap();

            assert!(end_date > start_date);
        }
    }
}
