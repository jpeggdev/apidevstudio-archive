//! Template Engine
//!
//! Provides Handlebars template processing with fake data helpers for generating
//! dynamic mock responses. Supports request context (params, query, body, headers).

use fake::faker::address::en::{
    BuildingNumber, CityName, CountryName, Latitude, Longitude, StateAbbr, StreetName, ZipCode,
};
use fake::faker::company::en::CompanyName;
use fake::faker::internet::en::{DomainSuffix, IPv4, IPv6, SafeEmail, UserAgent, Username};
use fake::faker::lorem::en::{Paragraph, Sentence, Word};
use fake::faker::name::en::{FirstName, LastName, Name};
use fake::faker::phone_number::en::PhoneNumber;
use fake::Fake;
use handlebars::{Context, Handlebars, Helper, HelperResult, Output, RenderContext};
use rand::Rng;
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::OnceLock;

/// Template context containing request data and environment variables
#[derive(Debug, Clone, Serialize)]
pub struct TemplateContext {
    pub params: HashMap<String, String>,
    pub query: HashMap<String, String>,
    pub body: Value,
    pub headers: HashMap<String, String>,
    pub env: HashMap<String, String>,
}

impl Default for TemplateContext {
    fn default() -> Self {
        Self {
            params: HashMap::new(),
            query: HashMap::new(),
            body: Value::Null,
            headers: HashMap::new(),
            env: HashMap::new(),
        }
    }
}

/// Global template engine instance
static TEMPLATE_ENGINE: OnceLock<TemplateEngine> = OnceLock::new();

/// Get or initialize the global template engine
pub fn get_template_engine() -> &'static TemplateEngine {
    TEMPLATE_ENGINE.get_or_init(TemplateEngine::new)
}

/// Template engine with registered Handlebars helpers
pub struct TemplateEngine {
    handlebars: Handlebars<'static>,
}

impl TemplateEngine {
    /// Create a new template engine with all helpers registered
    pub fn new() -> Self {
        let mut hb = create_handlebars_with_helpers();
        hb.set_strict_mode(true);
        Self { handlebars: hb }
    }

    /// Render a template string with the given context
    pub fn render(
        &self,
        template: &str,
        context: &TemplateContext,
    ) -> Result<String, TemplateError> {
        self.render_with_options(template, context, true)
    }

    /// Render a template string with the given context and strict mode option.
    ///
    /// When `strict_mode` is true (default), missing variables cause clear errors like:
    /// "Variable 'foo' not found in path 'params.foo'"
    ///
    /// When `strict_mode` is false, missing variables render as empty strings (lenient mode).
    pub fn render_with_options(
        &self,
        template: &str,
        context: &TemplateContext,
        strict_mode: bool,
    ) -> Result<String, TemplateError> {
        let data = json!({
            "params": context.params,
            "query": context.query,
            "body": context.body,
            "headers": context.headers,
            "env": context.env,
        });

        if strict_mode {
            // Use the pre-configured strict handlebars instance
            self.handlebars
                .render_template(template, &data)
                .map_err(|e| TemplateError::RenderError(format_strict_error(&e)))
        } else {
            // Create a lenient handlebars instance for this render
            let mut lenient_hb = create_handlebars_with_helpers();
            lenient_hb.set_strict_mode(false);
            lenient_hb
                .render_template(template, &data)
                .map_err(|e| TemplateError::RenderError(e.to_string()))
        }
    }
}

/// Format strict mode errors with clearer messages
fn format_strict_error(e: &handlebars::RenderError) -> String {
    let msg = e.to_string();
    // Handlebars strict mode errors mention "strict mode" or "not found"
    // Make it clear this is intentional for catching typos
    if msg.contains("strict mode") || msg.contains("not found") {
        format!(
            "{} (disable strict_templates per-endpoint if optional variables are needed)",
            msg
        )
    } else {
        msg
    }
}

/// Create a Handlebars instance with all helpers registered (without strict mode set)
fn create_handlebars_with_helpers() -> Handlebars<'static> {
    let mut hb = Handlebars::new();

    // Identity helpers
    hb.register_helper("uuid", Box::new(uuid_helper));

    // Name helpers
    hb.register_helper("name", Box::new(name_helper));
    hb.register_helper("firstName", Box::new(first_name_helper));
    hb.register_helper("lastName", Box::new(last_name_helper));

    // Contact helpers
    hb.register_helper("email", Box::new(email_helper));
    hb.register_helper("username", Box::new(username_helper));
    hb.register_helper("password", Box::new(password_helper));
    hb.register_helper("phone", Box::new(phone_helper));

    // Address helpers
    hb.register_helper("address", Box::new(address_helper));
    hb.register_helper("city", Box::new(city_helper));
    hb.register_helper("state", Box::new(state_helper));
    hb.register_helper("zipCode", Box::new(zip_code_helper));
    hb.register_helper("country", Box::new(country_helper));
    hb.register_helper("latitude", Box::new(latitude_helper));
    hb.register_helper("longitude", Box::new(longitude_helper));

    // Company helpers
    hb.register_helper("company", Box::new(company_helper));
    hb.register_helper("jobTitle", Box::new(job_title_helper));

    // Internet helpers
    hb.register_helper("url", Box::new(url_helper));
    hb.register_helper("domain", Box::new(domain_helper));
    hb.register_helper("ipv4", Box::new(ipv4_helper));
    hb.register_helper("ipv6", Box::new(ipv6_helper));
    hb.register_helper("userAgent", Box::new(user_agent_helper));

    // Color helper
    hb.register_helper("color", Box::new(color_helper));

    // Date helpers
    hb.register_helper("date", Box::new(date_helper));
    hb.register_helper("pastDate", Box::new(past_date_helper));
    hb.register_helper("futureDate", Box::new(future_date_helper));
    hb.register_helper("timestamp", Box::new(timestamp_helper));
    hb.register_helper("now", Box::new(now_helper));

    // Lorem helpers
    hb.register_helper("lorem", Box::new(lorem_helper));
    hb.register_helper("sentence", Box::new(sentence_helper));
    hb.register_helper("word", Box::new(word_helper));

    // Number helpers
    hb.register_helper("number", Box::new(number_helper));
    hb.register_helper("randomInt", Box::new(number_helper)); // Alias
    hb.register_helper("float", Box::new(float_helper));
    hb.register_helper("randomFloat", Box::new(float_helper)); // Alias
    hb.register_helper("boolean", Box::new(boolean_helper));

    // Array helpers
    hb.register_helper("repeat", Box::new(repeat_helper));
    hb.register_helper("array", Box::new(array_helper));
    hb.register_helper("randomElement", Box::new(random_element_helper));
    hb.register_helper("oneOf", Box::new(random_element_helper)); // Alias

    hb
}

impl Default for TemplateEngine {
    fn default() -> Self {
        Self::new()
    }
}

/// Template processing errors
#[derive(Debug, thiserror::Error)]
pub enum TemplateError {
    #[error("Template render error: {0}")]
    RenderError(String),
}

// ============================================================================
// Helper Functions
// ============================================================================

fn uuid_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    out.write(&uuid::Uuid::new_v4().to_string())?;
    Ok(())
}

fn name_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let name: String = Name().fake();
    out.write(&name)?;
    Ok(())
}

fn first_name_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let name: String = FirstName().fake();
    out.write(&name)?;
    Ok(())
}

fn last_name_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let name: String = LastName().fake();
    out.write(&name)?;
    Ok(())
}

fn email_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let email: String = SafeEmail().fake();
    out.write(&email)?;
    Ok(())
}

fn username_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let username: String = Username().fake();
    out.write(&username)?;
    Ok(())
}

fn password_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    // Generate a random password-like string
    let chars: Vec<char> = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%"
        .chars()
        .collect();
    let mut rng = rand::thread_rng();
    let password: String = (0..12)
        .map(|_| chars[rng.gen_range(0..chars.len())])
        .collect();
    out.write(&password)?;
    Ok(())
}

fn phone_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let phone: String = PhoneNumber().fake();
    out.write(&phone)?;
    Ok(())
}

fn address_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let number: String = BuildingNumber().fake();
    let street: String = StreetName().fake();
    out.write(&format!("{} {}", number, street))?;
    Ok(())
}

fn city_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let city: String = CityName().fake();
    out.write(&city)?;
    Ok(())
}

fn state_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let state: String = StateAbbr().fake();
    out.write(&state)?;
    Ok(())
}

fn zip_code_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let zip: String = ZipCode().fake();
    out.write(&zip)?;
    Ok(())
}

fn country_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let country: String = CountryName().fake();
    out.write(&country)?;
    Ok(())
}

fn latitude_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let lat: f64 = Latitude().fake();
    out.write(&format!("{:.6}", lat))?;
    Ok(())
}

fn longitude_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let lng: f64 = Longitude().fake();
    out.write(&format!("{:.6}", lng))?;
    Ok(())
}

fn company_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let company: String = CompanyName().fake();
    out.write(&company)?;
    Ok(())
}

fn job_title_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let titles = [
        "Software Engineer",
        "Product Manager",
        "Designer",
        "Data Scientist",
        "DevOps Engineer",
        "QA Engineer",
        "Tech Lead",
        "CTO",
        "CEO",
        "Marketing Manager",
    ];
    let mut rng = rand::thread_rng();
    let title = titles[rng.gen_range(0..titles.len())];
    out.write(title)?;
    Ok(())
}

fn url_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let domain: String = DomainSuffix().fake();
    let word: String = Word().fake();
    out.write(&format!("https://{}.{}", word.to_lowercase(), domain))?;
    Ok(())
}

fn domain_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let suffix: String = DomainSuffix().fake();
    let word: String = Word().fake();
    out.write(&format!("{}.{}", word.to_lowercase(), suffix))?;
    Ok(())
}

fn ipv4_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let ip: String = IPv4().fake();
    out.write(&ip)?;
    Ok(())
}

fn ipv6_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let ip: String = IPv6().fake();
    out.write(&ip)?;
    Ok(())
}

fn user_agent_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let ua: String = UserAgent().fake();
    out.write(&ua)?;
    Ok(())
}

fn color_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let colors = [
        "red", "blue", "green", "yellow", "orange", "purple", "pink", "brown", "black", "white",
        "gray", "cyan", "magenta", "lime", "teal", "indigo", "violet", "maroon", "navy", "olive",
    ];
    let mut rng = rand::thread_rng();
    let color = colors[rng.gen_range(0..colors.len())];
    out.write(color)?;
    Ok(())
}

fn date_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let now = chrono::Utc::now();
    let days_ago = rand::thread_rng().gen_range(0..30);
    let date = now - chrono::Duration::days(days_ago);
    out.write(&date.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string())?;
    Ok(())
}

fn past_date_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let now = chrono::Utc::now();
    let days_ago = rand::thread_rng().gen_range(30..365);
    let date = now - chrono::Duration::days(days_ago);
    out.write(&date.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string())?;
    Ok(())
}

fn future_date_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let now = chrono::Utc::now();
    let days_ahead = rand::thread_rng().gen_range(1..365);
    let date = now + chrono::Duration::days(days_ahead);
    out.write(&date.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string())?;
    Ok(())
}

fn timestamp_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let now = chrono::Utc::now();
    out.write(&now.timestamp_millis().to_string())?;
    Ok(())
}

fn now_helper(
    h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let now = chrono::Utc::now();

    // Check for format argument with reasonable bounds
    let format = h
        .param(0)
        .and_then(|v| v.value().as_str())
        .filter(|s| s.len() <= 100) // Limit format string length
        .unwrap_or("%Y-%m-%dT%H:%M:%S%.3fZ");

    out.write(&now.format(format).to_string())?;
    Ok(())
}

fn lorem_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let paragraph: String = Paragraph(3..5).fake();
    out.write(&paragraph)?;
    Ok(())
}

fn sentence_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let sentence: String = Sentence(5..10).fake();
    out.write(&sentence)?;
    Ok(())
}

fn word_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let word: String = Word().fake();
    out.write(&word)?;
    Ok(())
}

fn number_helper(
    h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let min = h.param(0).and_then(|v| v.value().as_i64()).unwrap_or(0) as i32;
    let max = h.param(1).and_then(|v| v.value().as_i64()).unwrap_or(100) as i32;

    let mut rng = rand::thread_rng();
    let num = rng.gen_range(min..=max);
    out.write(&num.to_string())?;
    Ok(())
}

fn float_helper(
    h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let min = h.param(0).and_then(|v| v.value().as_f64()).unwrap_or(0.0);
    let max = h.param(1).and_then(|v| v.value().as_f64()).unwrap_or(100.0);
    let precision = h.param(2).and_then(|v| v.value().as_u64()).unwrap_or(2) as usize;

    let mut rng = rand::thread_rng();
    let num: f64 = rng.gen_range(min..max);
    out.write(&format!("{:.prec$}", num, prec = precision))?;
    Ok(())
}

fn boolean_helper(
    _h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let mut rng = rand::thread_rng();
    let b: bool = rng.gen();
    out.write(if b { "true" } else { "false" })?;
    Ok(())
}

fn repeat_helper(
    h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    // Simple repeat helper - just outputs the count
    // Note: Block helpers with template rendering are complex in handlebars 6.x
    // For now, we output placeholder text that can be processed
    let count = h.param(0).and_then(|v| v.value().as_u64()).unwrap_or(1) as usize;

    // Output a JSON array of indices that can be iterated
    let indices: Vec<usize> = (0..count).collect();
    out.write(&serde_json::to_string(&indices).unwrap_or_else(|_| "[]".to_string()))?;

    Ok(())
}

fn array_helper(
    h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let count = h.param(0).and_then(|v| v.value().as_u64()).unwrap_or(5) as usize;

    // Generate array of indices (for use in templates)
    let indices: Vec<usize> = (0..count).collect();
    out.write(&serde_json::to_string(&indices).unwrap_or_else(|_| "[]".to_string()))?;
    Ok(())
}

fn random_element_helper(
    h: &Helper,
    _: &Handlebars,
    _: &Context,
    _: &mut RenderContext,
    out: &mut dyn Output,
) -> HelperResult {
    let params: Vec<&str> = h
        .params()
        .iter()
        .filter_map(|p| p.value().as_str())
        .collect();

    if params.is_empty() {
        return Ok(());
    }

    let mut rng = rand::thread_rng();
    let idx = rng.gen_range(0..params.len());
    out.write(params[idx])?;
    Ok(())
}

/// Convenience function to process a template string (strict mode enabled by default)
pub fn process_template(
    template: &str,
    context: &TemplateContext,
) -> Result<String, TemplateError> {
    get_template_engine().render(template, context)
}

/// Convenience function to process a template string with strict mode option.
///
/// When `strict_mode` is true (default), missing variables cause clear errors.
/// When `strict_mode` is false, missing variables render as empty strings.
pub fn process_template_with_strict(
    template: &str,
    context: &TemplateContext,
    strict_mode: bool,
) -> Result<String, TemplateError> {
    get_template_engine().render_with_options(template, context, strict_mode)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_uuid_helper() {
        let engine = TemplateEngine::new();
        let ctx = TemplateContext::default();
        let result = engine.render("{{uuid}}", &ctx).unwrap();
        assert_eq!(result.len(), 36); // UUID format
    }

    #[test]
    fn test_params_context() {
        let engine = TemplateEngine::new();
        let mut ctx = TemplateContext::default();
        ctx.params.insert("id".to_string(), "123".to_string());
        let result = engine.render("User ID: {{params.id}}", &ctx).unwrap();
        assert_eq!(result, "User ID: 123");
    }

    #[test]
    fn test_number_with_range() {
        let engine = TemplateEngine::new();
        let ctx = TemplateContext::default();
        let result = engine.render("{{number 1 10}}", &ctx).unwrap();
        let num: i32 = result.parse().unwrap();
        assert!(num >= 1 && num <= 10);
    }

    #[test]
    fn test_random_element() {
        let engine = TemplateEngine::new();
        let ctx = TemplateContext::default();
        let result = engine
            .render("{{randomElement \"a\" \"b\" \"c\"}}", &ctx)
            .unwrap();
        assert!(result == "a" || result == "b" || result == "c");
    }

    #[test]
    fn test_strict_mode_enabled_catches_missing_variable() {
        let engine = TemplateEngine::new();
        let ctx = TemplateContext::default();
        // With strict mode (default), missing variable should cause error
        let result = engine.render_with_options("Hello {{params.name}}", &ctx, true);
        assert!(result.is_err());
        let err = result.unwrap_err().to_string();
        // Handlebars strict mode error message contains "strict mode"
        assert!(
            err.contains("strict mode") || err.contains("not found"),
            "Error should mention strict mode: {}",
            err
        );
    }

    #[test]
    fn test_strict_mode_disabled_allows_missing_variable() {
        let engine = TemplateEngine::new();
        let ctx = TemplateContext::default();
        // With strict mode disabled, missing variable should render as empty string
        let result = engine.render_with_options("Hello {{params.name}}", &ctx, false);
        assert!(result.is_ok());
        assert_eq!(result.unwrap(), "Hello ");
    }

    #[test]
    fn test_default_render_is_strict() {
        let engine = TemplateEngine::new();
        let ctx = TemplateContext::default();
        // Default render() should use strict mode
        let result = engine.render("{{params.nonexistent}}", &ctx);
        assert!(result.is_err());
    }

    #[test]
    fn test_process_template_with_strict_function() {
        let ctx = TemplateContext::default();

        // Strict mode should fail on missing variable
        let strict_result = process_template_with_strict("{{params.foo}}", &ctx, true);
        assert!(strict_result.is_err());

        // Lenient mode should succeed with empty string
        let lenient_result = process_template_with_strict("{{params.foo}}", &ctx, false);
        assert!(lenient_result.is_ok());
        assert_eq!(lenient_result.unwrap(), "");
    }
}
