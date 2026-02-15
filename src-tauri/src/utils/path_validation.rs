//! Path validation utilities to prevent path traversal attacks

use std::path::Path;

/// Validates a file path to prevent path traversal attacks
/// Returns Ok(()) if the path is safe, Err with message otherwise
pub fn validate_file_path(path: &str) -> Result<(), String> {
    // Check for empty path
    if path.is_empty() {
        return Err("File path cannot be empty".to_string());
    }

    // Check for null bytes (could bypass validation)
    if path.contains('\0') {
        return Err("Invalid file path: contains null byte".to_string());
    }

    // Check for path traversal sequences
    let path_obj = Path::new(path);

    for component in path_obj.components() {
        if let std::path::Component::ParentDir = component {
            return Err("Invalid file path: path traversal not allowed".to_string());
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_path_traversal_blocked() {
        assert!(validate_file_path("../../../etc/passwd").is_err());
        assert!(validate_file_path("/home/user/../../../etc/passwd").is_err());
    }

    #[test]
    fn test_null_byte_blocked() {
        assert!(validate_file_path("/home/user/file\0.txt").is_err());
    }

    #[test]
    fn test_empty_path_blocked() {
        assert!(validate_file_path("").is_err());
    }

    #[test]
    fn test_valid_paths() {
        assert!(validate_file_path("/home/user/file.json").is_ok());
        assert!(validate_file_path("C:\\Users\\user\\file.json").is_ok());
    }
}
