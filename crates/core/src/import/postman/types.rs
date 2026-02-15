//! Type definitions for Postman Collection v2.1 format

use serde::Deserialize;

/// Root of a Postman Collection v2.1
#[derive(Debug, Clone, Deserialize)]
pub struct PostmanCollection {
    pub info: CollectionInfo,
    #[serde(default)]
    pub item: Vec<PostmanItem>,
    #[serde(default)]
    pub variable: Vec<PostmanVariable>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CollectionInfo {
    pub name: String,
    pub schema: String,
    #[serde(default)]
    pub description: Option<String>,
}

/// Can be either a folder (has item array) or a request (has request object)
#[derive(Debug, Clone, Deserialize)]
pub struct PostmanItem {
    pub name: String,
    #[serde(default)]
    pub item: Vec<PostmanItem>,
    pub request: Option<PostmanRequest>,
    #[serde(default)]
    pub response: Vec<PostmanResponse>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PostmanRequest {
    pub method: String,
    pub url: PostmanUrl,
    #[serde(default)]
    pub header: Vec<PostmanHeader>,
    pub body: Option<PostmanBody>,
    #[serde(default)]
    pub description: Option<String>,
}

/// URL can be a string or an object
#[derive(Debug, Clone, Deserialize)]
#[serde(untagged)]
pub enum PostmanUrl {
    String(String),
    Object(PostmanUrlObject),
}

#[derive(Debug, Clone, Deserialize)]
pub struct PostmanUrlObject {
    pub raw: String,
    #[serde(default)]
    pub host: Vec<String>,
    #[serde(default)]
    pub path: Vec<String>,
    #[serde(default)]
    pub query: Vec<PostmanQueryParam>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PostmanQueryParam {
    pub key: String,
    #[serde(default)]
    pub value: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PostmanHeader {
    pub key: String,
    pub value: String,
    #[serde(default)]
    pub disabled: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PostmanBody {
    pub mode: Option<String>,
    pub raw: Option<String>,
    #[serde(default)]
    pub options: Option<PostmanBodyOptions>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PostmanBodyOptions {
    pub raw: Option<PostmanRawOptions>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PostmanRawOptions {
    pub language: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PostmanResponse {
    pub name: String,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub code: Option<u16>,
    #[serde(default)]
    pub body: Option<String>,
    #[serde(default)]
    pub header: Vec<PostmanHeader>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PostmanVariable {
    pub key: String,
    #[serde(default)]
    pub value: Option<String>,
    #[serde(default)]
    pub disabled: bool,
}

impl PostmanCollection {
    /// Check if this is a valid v2.1 collection
    pub fn is_v21(&self) -> bool {
        self.info.schema.contains("v2.1")
    }
}

impl PostmanItem {
    /// Returns true if this is a folder (has nested items, no request)
    pub fn is_folder(&self) -> bool {
        self.request.is_none() && !self.item.is_empty()
    }

    /// Returns true if this is a request
    pub fn is_request(&self) -> bool {
        self.request.is_some()
    }
}

impl PostmanUrl {
    /// Get the raw URL string
    pub fn raw(&self) -> &str {
        match self {
            PostmanUrl::String(s) => s,
            PostmanUrl::Object(obj) => &obj.raw,
        }
    }
}
