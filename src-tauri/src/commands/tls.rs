use apidevstudio_core::tls::{
    get_certs_dir, get_trust_instructions, load_or_generate_cert, CertificateInfo,
    TrustInstructions,
};
use apidevstudio_core::Database;
use serde::{Deserialize, Serialize};
use std::fs;
use tauri::State;

/// Status of the certificate
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CertificateStatus {
    /// Whether a certificate exists
    pub exists: bool,
    /// Path to the certificate file
    pub cert_path: Option<String>,
    /// Path to the private key file
    pub key_path: Option<String>,
    /// SHA-256 fingerprint of the certificate
    pub fingerprint: Option<String>,
    /// When the certificate expires (ISO 8601)
    pub expires_at: Option<String>,
    /// Days until expiry
    pub days_until_expiry: Option<i64>,
}

/// Get the current certificate status
#[tauri::command]
pub async fn get_certificate_status() -> Result<CertificateStatus, String> {
    let certs_dir = get_certs_dir().map_err(|e| e.to_string())?;
    let cert_path = certs_dir.join("localhost.crt");
    let key_path = certs_dir.join("localhost.key");

    if !cert_path.exists() || !key_path.exists() {
        return Ok(CertificateStatus {
            exists: false,
            cert_path: None,
            key_path: None,
            fingerprint: None,
            expires_at: None,
            days_until_expiry: None,
        });
    }

    // Try to load the certificate info
    match load_or_generate_cert() {
        Ok(info) => Ok(CertificateStatus {
            exists: true,
            cert_path: Some(info.cert_path.display().to_string()),
            key_path: Some(info.key_path.display().to_string()),
            fingerprint: Some(info.fingerprint),
            expires_at: Some(info.expires_at),
            days_until_expiry: Some(info.days_until_expiry),
        }),
        Err(_e) => {
            // Certificate exists but couldn't be loaded - return exists but no details
            Ok(CertificateStatus {
                exists: true,
                cert_path: Some(cert_path.display().to_string()),
                key_path: Some(key_path.display().to_string()),
                fingerprint: None,
                expires_at: None,
                days_until_expiry: Some(-1), // Indicates error
            })
        }
    }
}

/// Generate a new self-signed certificate
#[tauri::command]
pub async fn generate_certificate(db: State<'_, Database>) -> Result<CertificateInfo, String> {
    // Check Pro license - HTTPS is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("HTTPS certificates are a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // Delete existing cert files if they exist
    let certs_dir = get_certs_dir().map_err(|e| e.to_string())?;
    let cert_path = certs_dir.join("localhost.crt");
    let key_path = certs_dir.join("localhost.key");

    if cert_path.exists() {
        fs::remove_file(&cert_path).map_err(|e| format!("Failed to remove old cert: {}", e))?;
    }
    if key_path.exists() {
        fs::remove_file(&key_path).map_err(|e| format!("Failed to remove old key: {}", e))?;
    }

    // Generate new certificate
    apidevstudio_core::tls::generate_self_signed_cert(&certs_dir).map_err(|e| e.to_string())
}

/// Get platform-specific instructions for trusting the certificate
#[tauri::command]
pub async fn get_certificate_trust_instructions() -> Result<TrustInstructions, String> {
    let certs_dir = get_certs_dir().map_err(|e| e.to_string())?;
    let cert_path = certs_dir.join("localhost.crt");

    if !cert_path.exists() {
        return Err("No certificate exists. Generate one first.".to_string());
    }

    Ok(get_trust_instructions(&cert_path))
}
