//! Error Reporting Module
//!
//! Provides error reporting infrastructure including:
//! - Type definitions for error reports
//! - Breadcrumb tracking
//! - State collection
//! - Report generation

pub mod breadcrumbs;
pub mod types;

pub use breadcrumbs::*;
pub use types::*;
