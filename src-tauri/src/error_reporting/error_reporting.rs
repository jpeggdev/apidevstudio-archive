//! Error Reporting Module
//!
//! Handles error capture, state collection, and report generation

pub mod collector;
pub mod command_wrapper;
pub mod generator;
pub mod panic_handler;
pub mod privacy;
pub mod storage;
pub mod utils;

// Re-export main types
pub use collector::StateCollector;
pub use command_wrapper::track_command;
pub use generator::ReportGenerator;
pub use panic_handler::install_panic_handler;
pub use privacy::PrivacyRedactor;
pub use storage::ReportStorage;
