//! Validation module
//!
//! Provides SSRF protection and contract validation against OpenAPI specs.

pub mod contract;
mod ssrf_impl;

pub use contract::{
    validate_request, CheckType, ContractSummary, RequestData, ValidationCheck, ValidationResult,
    ValidationStatus,
};
pub use ssrf_impl::{is_private_ip, validate_url_not_private, SsrfError, ValidatedUrl};
