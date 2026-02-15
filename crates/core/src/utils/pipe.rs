//! Pipe trait for method chaining
//!
//! Enables fluent-style transformations like:
//! ```ignore
//! value.pipe(serde_json::from_value)
//! ```

use serde_json::Value;

/// Helper trait to enable method chaining
pub trait Pipe: Sized {
    fn pipe<T, F: FnOnce(Self) -> T>(self, f: F) -> T {
        f(self)
    }
}

impl Pipe for Value {}
