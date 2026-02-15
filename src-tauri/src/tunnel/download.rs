use sha2::{Digest, Sha256};
use std::fs;
#[cfg(not(target_os = "macos"))]
use std::fs::File;
#[cfg(not(target_os = "macos"))]
use std::io::Write;
use std::path::PathBuf;
use tauri::AppHandle;
use tauri::Manager;

/// Known SHA256 checksums for cloudflared binaries.
/// These should be updated when a new version is supported.
/// Checksums are from official Cloudflare releases.
///
/// Source: https://github.com/cloudflare/cloudflared/releases/latest
/// Last updated: 2026-01-29 for cloudflared 2026.1.2
#[cfg(all(target_os = "windows", target_arch = "x86_64"))]
const CLOUDFLARED_CHECKSUM: &str =
    "6304f5e1c017c038fb74a02c0157b2b63d4bc1f15709c639fcc08cb6dbe4c126"; // cloudflared-windows-amd64.exe

#[cfg(all(target_os = "windows", target_arch = "aarch64"))]
const CLOUDFLARED_CHECKSUM: &str = ""; // Not available in official releases (Windows ARM64 not supported by cloudflared)

#[cfg(all(target_os = "macos", target_arch = "x86_64"))]
const CLOUDFLARED_CHECKSUM: &str =
    "f7726beb912ad3314e11f95719f8b303502e8e4932b810732ba9ef2330bd0848"; // cloudflared-darwin-amd64.tgz

#[cfg(all(target_os = "macos", target_arch = "aarch64"))]
const CLOUDFLARED_CHECKSUM: &str =
    "f450d90e86129dac1fab1f35ee185eb02b0e23bef3e3dcfb0ce45c48fad70390"; // cloudflared-darwin-arm64.tgz

#[cfg(all(target_os = "linux", target_arch = "x86_64"))]
const CLOUDFLARED_CHECKSUM: &str =
    "e157c54e929cc289cbd53860453168c2fe3439eb55e2e965a56579252585d9c1"; // cloudflared-linux-amd64

#[cfg(all(target_os = "linux", target_arch = "aarch64"))]
const CLOUDFLARED_CHECKSUM: &str =
    "1362498b9975e018f290cc4412af61391cca65cccbc06f2d8b128324ae9a18ef"; // cloudflared-linux-arm64

// Fallback for other platforms
#[cfg(not(any(
    all(target_os = "windows", target_arch = "x86_64"),
    all(target_os = "windows", target_arch = "aarch64"),
    all(target_os = "macos", target_arch = "x86_64"),
    all(target_os = "macos", target_arch = "aarch64"),
    all(target_os = "linux", target_arch = "x86_64"),
    all(target_os = "linux", target_arch = "aarch64"),
)))]
const CLOUDFLARED_CHECKSUM: &str = "";

/// Compute SHA256 hash of bytes and return as lowercase hex string
fn compute_sha256(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    let result = hasher.finalize();
    hex::encode(result)
}

/// Verify SHA256 checksum of downloaded bytes
fn verify_checksum(bytes: &[u8], expected: &str) -> Result<(), String> {
    // Require a valid checksum - empty or missing checksum is a security risk
    if expected.is_empty() {
        log::error!("No checksum configured for this platform. Cannot verify download.");
        return Err(
            "SHA256 checksum verification failed: No checksum configured for this platform. \
             Please update to a version with checksum verification support."
                .to_string(),
        );
    }

    let actual = compute_sha256(bytes);
    if actual.eq_ignore_ascii_case(expected) {
        log::info!("SHA256 checksum verified successfully");
        Ok(())
    } else {
        log::error!("SHA256 checksum mismatch!");
        log::error!("Expected: {}", expected);
        log::error!("Actual:   {}", actual);
        Err(format!(
            "SHA256 checksum verification failed. Expected {}, got {}. \
             The downloaded file may be corrupted or tampered with.",
            expected, actual
        ))
    }
}

/// Get the directory where we store downloaded binaries
pub fn get_binaries_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let app_data = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;

    let bin_dir = app_data.join("bin");

    if !bin_dir.exists() {
        fs::create_dir_all(&bin_dir)
            .map_err(|e| format!("Failed to create bin directory: {}", e))?;
    }

    Ok(bin_dir)
}

/// Get the path where cloudflared would be stored
pub fn get_cloudflared_path(app: &AppHandle) -> Result<PathBuf, String> {
    let bin_dir = get_binaries_dir(app)?;

    #[cfg(target_os = "windows")]
    let filename = "cloudflared.exe";

    #[cfg(not(target_os = "windows"))]
    let filename = "cloudflared";

    Ok(bin_dir.join(filename))
}

/// Check if cloudflared is already downloaded
pub fn is_cloudflared_downloaded(app: &AppHandle) -> Result<bool, String> {
    let path = get_cloudflared_path(app)?;
    Ok(path.exists())
}

/// Get the download URL for cloudflared based on current platform
fn get_cloudflared_download_url() -> Result<&'static str, String> {
    #[cfg(all(target_os = "windows", target_arch = "x86_64"))]
    return Ok("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe");

    #[cfg(all(target_os = "windows", target_arch = "aarch64"))]
    return Ok("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-arm64.exe");

    #[cfg(all(target_os = "macos", target_arch = "x86_64"))]
    return Ok("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-amd64.tgz");

    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    return Ok("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-arm64.tgz");

    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    return Ok("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64");

    #[cfg(all(target_os = "linux", target_arch = "aarch64"))]
    return Ok("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64");

    #[allow(unreachable_code)]
    Err("Unsupported platform".to_string())
}

/// Download cloudflared binary with SHA256 checksum verification
///
/// Security: Downloads the binary over HTTPS and verifies its SHA256 checksum
/// against known good values. If verification fails, the file is deleted.
pub async fn download_cloudflared(app: &AppHandle) -> Result<PathBuf, String> {
    let url = get_cloudflared_download_url()?;
    let dest_path = get_cloudflared_path(app)?;

    log::info!("Downloading cloudflared from: {}", url);
    log::info!("Destination: {:?}", dest_path);

    // Download the file
    let response = reqwest::get(url)
        .await
        .map_err(|e| format!("Failed to download: {}", e))?;

    if !response.status().is_success() {
        return Err(format!(
            "Download failed with status: {}",
            response.status()
        ));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Failed to read response: {}", e))?;

    // Verify SHA256 checksum before writing to disk
    verify_checksum(&bytes, CLOUDFLARED_CHECKSUM)?;

    // Handle .tgz files for macOS
    #[cfg(target_os = "macos")]
    {
        use flate2::read::GzDecoder;
        use std::io::Cursor;
        use tar::Archive;

        let cursor = Cursor::new(&bytes);
        let decoder = GzDecoder::new(cursor);
        let mut archive = Archive::new(decoder);

        let bin_dir = get_binaries_dir(app)?;
        // Canonicalize the target directory for accurate path comparison
        let canonical_bin_dir = fs::canonicalize(&bin_dir)
            .map_err(|e| format!("Failed to canonicalize bin directory: {}", e))?;

        // Track extracted files for cleanup on failure
        let mut extracted_files: Vec<PathBuf> = Vec::new();

        // Extract with path validation to prevent zip-slip attacks (defense-in-depth)
        // Primary protection is SHA256 checksum verification, but we validate paths anyway
        let extraction_result: Result<(), String> = (|| {
            for entry in archive
                .entries()
                .map_err(|e| format!("Failed to read archive: {}", e))?
            {
                let mut entry = entry.map_err(|e| format!("Failed to read entry: {}", e))?;
                let entry_path = entry
                    .path()
                    .map_err(|e| format!("Invalid entry path: {}", e))?;

                // Pre-extraction validation: reject paths with parent directory components
                if entry_path
                    .components()
                    .any(|c| matches!(c, std::path::Component::ParentDir))
                {
                    return Err(
                        "Archive contains path traversal attack: entry contains '..' component"
                            .to_string(),
                    );
                }

                // Pre-extraction validation: reject absolute paths
                if entry_path.is_absolute() {
                    return Err(
                        "Archive contains path traversal attack: entry has absolute path"
                            .to_string(),
                    );
                }

                // Skip empty paths or paths that are just "."
                if entry_path.as_os_str().is_empty() {
                    continue;
                }

                let full_path = bin_dir.join(&entry_path);

                // Pre-extraction check: basic starts_with validation
                if !full_path.starts_with(&bin_dir) {
                    return Err("Archive entry escapes target directory".to_string());
                }

                // Extract the file
                entry
                    .unpack(&full_path)
                    .map_err(|e| format!("Failed to extract entry: {}", e))?;

                extracted_files.push(full_path.clone());

                // Post-extraction validation: canonicalize to resolve symlinks and verify path
                // This catches symlink-based attacks where the file exists but points outside target
                let canonical_path = fs::canonicalize(&full_path)
                    .map_err(|e| format!("Failed to canonicalize extracted file: {}", e))?;

                if !canonical_path.starts_with(&canonical_bin_dir) {
                    return Err(format!(
                        "Archive entry escapes target directory after extraction (possible symlink attack). \
                         Expected path within {:?}, got {:?}",
                        canonical_bin_dir, canonical_path
                    ));
                }
            }
            Ok(())
        })();

        // If extraction failed, clean up any partially extracted files
        if let Err(ref e) = extraction_result {
            log::error!("Archive extraction failed: {}", e);
            log::info!(
                "Cleaning up {} partially extracted files",
                extracted_files.len()
            );
            for file_path in extracted_files.iter().rev() {
                if let Err(cleanup_err) = fs::remove_file(file_path) {
                    log::warn!("Failed to clean up {:?}: {}", file_path, cleanup_err);
                }
            }
            return Err(extraction_result.unwrap_err());
        }

        // Make executable
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mut perms = fs::metadata(&dest_path)
                .map_err(|e| format!("Failed to get permissions: {}", e))?
                .permissions();
            perms.set_mode(0o755);
            fs::set_permissions(&dest_path, perms)
                .map_err(|e| format!("Failed to set permissions: {}", e))?;
        }
    }

    // Direct binary for Windows and Linux
    #[cfg(not(target_os = "macos"))]
    {
        let mut file =
            File::create(&dest_path).map_err(|e| format!("Failed to create file: {}", e))?;

        file.write_all(&bytes)
            .map_err(|e| format!("Failed to write file: {}", e))?;

        // Make executable on Linux
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mut perms = fs::metadata(&dest_path)
                .map_err(|e| format!("Failed to get permissions: {}", e))?
                .permissions();
            perms.set_mode(0o755);
            fs::set_permissions(&dest_path, perms)
                .map_err(|e| format!("Failed to set permissions: {}", e))?;
        }
    }

    log::info!("Successfully downloaded and verified cloudflared");
    Ok(dest_path)
}
