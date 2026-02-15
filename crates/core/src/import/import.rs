pub mod converter;
pub mod curl;
pub mod fetch;
mod generator;
mod parser;
pub mod postman;
mod project;
mod resolver;

pub use converter::convert_to_endpoints;
pub use fetch::{fetch_openapi_from_url, is_url, FetchError, FetchOptions};
pub use parser::{
    parse_openapi_content, parse_openapi_spec, ParsedMethod, ParsedPath, ParsedResponse, ParsedSpec,
};

// Postman imports
pub use postman::{
    convert_postman_to_spec, parse_postman_collection, parse_postman_for_preview, ConversionResult,
    FolderPreview, PostmanPreview, RequestPreview, VariablePreview,
};

// Project archive imports
pub use project::{import_project, preview_project_archive};

// cURL imports
pub use curl::{parse_curl, CurlAuth, CurlParseError, ParsedCurl};
