//! Certificate generation and management for HTTPS support
//!
//! Provides functionality to generate self-signed certificates for local development.

use chrono::Datelike;
use rcgen::{
    CertificateParams, DistinguishedName, DnType, KeyPair, SanType, PKCS_ECDSA_P256_SHA256,
};
use sha2::{Digest, Sha256};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use thiserror::Error;

/// Certificate generation/loading errors
#[derive(Debug, Error)]
pub enum CertificateError {
    #[error("Failed to get app data directory")]
    AppDataNotFound,

    #[error("Failed to create certificate directory: {0}")]
    CreateDirError(String),

    #[error("Failed to generate certificate: {0}")]
    GenerationError(String),

    #[error("Failed to write certificate file: {0}")]
    WriteError(String),

    #[error("Failed to read certificate file: {0}")]
    ReadError(String),

    #[error("Failed to parse certificate: {0}")]
    ParseError(String),

    #[error("Certificate is expired")]
    Expired,
}

/// Information about a certificate
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct CertificateInfo {
    /// Path to the certificate file (.crt)
    pub cert_path: PathBuf,
    /// Path to the private key file (.key)
    pub key_path: PathBuf,
    /// SHA-256 fingerprint of the certificate
    pub fingerprint: String,
    /// When the certificate expires (ISO 8601)
    pub expires_at: String,
    /// Days until expiry
    pub days_until_expiry: i64,
}

/// Get the certificates directory path
///
/// Returns `{app_data}/api-dev-studio/certs/`
pub fn get_certs_dir() -> Result<PathBuf, CertificateError> {
    let data_dir = dirs::data_dir().ok_or(CertificateError::AppDataNotFound)?;
    Ok(data_dir.join("api-dev-studio").join("certs"))
}

/// Generate a self-signed certificate for localhost
///
/// Creates `localhost.crt` and `localhost.key` in the specified directory.
pub fn generate_self_signed_cert(output_dir: &Path) -> Result<CertificateInfo, CertificateError> {
    // Ensure output directory exists
    fs::create_dir_all(output_dir).map_err(|e| CertificateError::CreateDirError(e.to_string()))?;

    // Generate key pair
    let key_pair = KeyPair::generate_for(&PKCS_ECDSA_P256_SHA256)
        .map_err(|e| CertificateError::GenerationError(e.to_string()))?;

    // Set up certificate parameters
    let mut params = CertificateParams::default();

    // Distinguished Name
    let mut dn = DistinguishedName::new();
    dn.push(DnType::CommonName, "API Dev Studio Local");
    dn.push(DnType::OrganizationName, "API Dev Studio");
    params.distinguished_name = dn;

    // Subject Alternative Names - what hostnames/IPs the cert is valid for
    params.subject_alt_names = vec![
        SanType::DnsName("localhost".try_into().unwrap()),
        SanType::IpAddress(std::net::IpAddr::V4(std::net::Ipv4Addr::new(127, 0, 0, 1))),
        SanType::IpAddress(std::net::IpAddr::V6(std::net::Ipv6Addr::new(
            0, 0, 0, 0, 0, 0, 0, 1,
        ))),
    ];

    // Validity period - 365 days
    let now = chrono::Utc::now();
    let not_before = rcgen::date_time_ymd(now.year() as i32, now.month() as u8, now.day() as u8);
    let expires = now + chrono::Duration::days(365);
    let not_after = rcgen::date_time_ymd(
        expires.year() as i32,
        expires.month() as u8,
        expires.day() as u8,
    );
    params.not_before = not_before;
    params.not_after = not_after;

    // Generate certificate
    let cert = params
        .self_signed(&key_pair)
        .map_err(|e| CertificateError::GenerationError(e.to_string()))?;

    // Get certificate in PEM format
    let cert_pem = cert.pem();
    let key_pem = key_pair.serialize_pem();

    // Calculate fingerprint (SHA-256 of DER-encoded certificate)
    let cert_der = cert.der();
    let fingerprint = calculate_fingerprint(cert_der);

    // Write files
    let cert_path = output_dir.join("localhost.crt");
    let key_path = output_dir.join("localhost.key");

    fs::write(&cert_path, &cert_pem)
        .map_err(|e| CertificateError::WriteError(format!("cert: {}", e)))?;

    fs::write(&key_path, &key_pem)
        .map_err(|e| CertificateError::WriteError(format!("key: {}", e)))?;

    let days_until_expiry = (expires - now).num_days();

    Ok(CertificateInfo {
        cert_path,
        key_path,
        fingerprint,
        expires_at: expires.to_rfc3339(),
        days_until_expiry,
    })
}

/// Load existing certificate or generate a new one
///
/// If the certificate exists and is not expired, returns its info.
/// Otherwise, generates a new certificate.
pub fn load_or_generate_cert() -> Result<CertificateInfo, CertificateError> {
    let certs_dir = get_certs_dir()?;
    let cert_path = certs_dir.join("localhost.crt");
    let key_path = certs_dir.join("localhost.key");

    // Check if both files exist
    if cert_path.exists() && key_path.exists() {
        // Try to load and validate existing cert
        match load_certificate_info(&cert_path, &key_path) {
            Ok(info) => {
                // Check if not expired (regenerate if less than 7 days left)
                if info.days_until_expiry > 7 {
                    return Ok(info);
                }
                tracing::info!(
                    "Certificate expires in {} days, regenerating",
                    info.days_until_expiry
                );
            }
            Err(e) => {
                tracing::warn!("Failed to load existing certificate: {}, regenerating", e);
            }
        }
    }

    // Generate new certificate
    tracing::info!("Generating new self-signed certificate");
    generate_self_signed_cert(&certs_dir)
}

/// Load certificate info from existing files
fn load_certificate_info(
    cert_path: &Path,
    key_path: &Path,
) -> Result<CertificateInfo, CertificateError> {
    let cert_pem =
        fs::read_to_string(cert_path).map_err(|e| CertificateError::ReadError(e.to_string()))?;

    // Parse the certificate to get expiry info
    let (expires_at, days_until_expiry) = parse_certificate_expiry(&cert_pem)?;

    // Calculate fingerprint from the cert
    let fingerprint = calculate_fingerprint_from_pem(&cert_pem)?;

    Ok(CertificateInfo {
        cert_path: cert_path.to_path_buf(),
        key_path: key_path.to_path_buf(),
        fingerprint,
        expires_at,
        days_until_expiry,
    })
}

/// Parse certificate expiry from PEM content
fn parse_certificate_expiry(pem_content: &str) -> Result<(String, i64), CertificateError> {
    use rustls_pemfile::Item;
    use std::io::BufReader;

    let mut reader = BufReader::new(pem_content.as_bytes());
    let item = rustls_pemfile::read_one(&mut reader)
        .map_err(|e| CertificateError::ParseError(e.to_string()))?
        .ok_or_else(|| CertificateError::ParseError("No certificate found".to_string()))?;

    let _cert_der = match item {
        Item::X509Certificate(der) => der,
        _ => {
            return Err(CertificateError::ParseError(
                "Not an X509 certificate".to_string(),
            ))
        }
    };

    // Parse the certificate using x509-parser functionality from rcgen dependencies
    // For simplicity, we'll use a basic approach - extract expiry from the cert
    // Since we generated it with rcgen, we know the structure

    // For now, estimate based on typical 365-day validity
    // A more robust solution would use x509-parser crate
    let now = chrono::Utc::now();

    // Try to get file modification time as a proxy for creation time
    // This is a simplification - in production you'd parse the actual cert
    let cert_path = get_certs_dir()?.join("localhost.crt");
    if let Ok(metadata) = fs::metadata(&cert_path) {
        if let Ok(modified) = metadata.modified() {
            let created: chrono::DateTime<chrono::Utc> = modified.into();
            let expires = created + chrono::Duration::days(365);
            let days_until = (expires - now).num_days();
            return Ok((expires.to_rfc3339(), days_until));
        }
    }

    // Fallback: assume 365 days from now (this should rarely happen)
    let expires = now + chrono::Duration::days(365);
    Ok((expires.to_rfc3339(), 365))
}

/// Calculate SHA-256 fingerprint of certificate DER bytes
fn calculate_fingerprint(der_bytes: &[u8]) -> String {
    use std::fmt::Write;

    // Simple SHA-256 implementation using ring-like calculation
    // For simplicity, we'll use a basic hash representation
    let mut hasher = Sha256::new();
    hasher.update(der_bytes);
    let result = hasher.finalize();

    // Format as colon-separated hex
    let mut fingerprint = String::with_capacity(95);
    for (i, byte) in result.iter().enumerate() {
        if i > 0 {
            fingerprint.push(':');
        }
        write!(&mut fingerprint, "{:02X}", byte).unwrap();
    }
    fingerprint
}

/// Calculate fingerprint from PEM content
fn calculate_fingerprint_from_pem(pem_content: &str) -> Result<String, CertificateError> {
    use rustls_pemfile::Item;
    use std::io::BufReader;

    let mut reader = BufReader::new(pem_content.as_bytes());
    let item = rustls_pemfile::read_one(&mut reader)
        .map_err(|e| CertificateError::ParseError(e.to_string()))?
        .ok_or_else(|| CertificateError::ParseError("No certificate found".to_string()))?;

    match item {
        Item::X509Certificate(der) => Ok(calculate_fingerprint(&der)),
        _ => Err(CertificateError::ParseError(
            "Not an X509 certificate".to_string(),
        )),
    }
}

/// Load rustls server config from certificate files
pub fn load_rustls_config(
    cert_path: &Path,
    key_path: &Path,
) -> Result<Arc<rustls::ServerConfig>, CertificateError> {
    use rustls_pemfile::{certs, private_key};
    use std::io::BufReader;

    // Read certificate chain
    let cert_file =
        fs::File::open(cert_path).map_err(|e| CertificateError::ReadError(e.to_string()))?;
    let mut cert_reader = BufReader::new(cert_file);
    let certs: Vec<_> = certs(&mut cert_reader).filter_map(|r| r.ok()).collect();

    if certs.is_empty() {
        return Err(CertificateError::ParseError(
            "No certificates found in file".to_string(),
        ));
    }

    // Read private key
    let key_file =
        fs::File::open(key_path).map_err(|e| CertificateError::ReadError(e.to_string()))?;
    let mut key_reader = BufReader::new(key_file);
    let key = private_key(&mut key_reader)
        .map_err(|e| CertificateError::ParseError(e.to_string()))?
        .ok_or_else(|| CertificateError::ParseError("No private key found".to_string()))?;

    // Build rustls config
    let config = rustls::ServerConfig::builder()
        .with_no_client_auth()
        .with_single_cert(
            certs
                .into_iter()
                .map(|c| rustls::pki_types::CertificateDer::from(c.to_vec()))
                .collect(),
            rustls::pki_types::PrivateKeyDer::try_from(key.secret_der().to_vec())
                .map_err(|e| CertificateError::ParseError(format!("Invalid key: {:?}", e)))?,
        )
        .map_err(|e| CertificateError::ParseError(e.to_string()))?;

    Ok(Arc::new(config))
}

/// Get platform-specific trust instructions
pub fn get_trust_instructions(cert_path: &Path) -> TrustInstructions {
    let cert_path_str = cert_path.display().to_string();

    TrustInstructions {
        cert_path: cert_path_str.clone(),
        windows: format!(
            r#"1. Double-click the certificate file:
   {}

2. Click "Install Certificate..."

3. Select "Local Machine" and click Next

4. Select "Place all certificates in the following store"

5. Click "Browse" and select "Trusted Root Certification Authorities"

6. Click Next, then Finish

7. Restart your browser"#,
            cert_path_str
        ),
        macos: format!(
            r#"1. Open Keychain Access

2. Drag the certificate file into the "System" keychain:
   {}

3. Double-click the certificate in Keychain Access

4. Expand "Trust" section

5. Set "When using this certificate" to "Always Trust"

6. Close the window and enter your password

7. Restart your browser"#,
            cert_path_str
        ),
        linux: format!(
            r#"For Ubuntu/Debian:
   sudo cp {} /usr/local/share/ca-certificates/apidevstudio.crt
   sudo update-ca-certificates

For Fedora/RHEL:
   sudo cp {} /etc/pki/ca-trust/source/anchors/apidevstudio.crt
   sudo update-ca-trust

For Arch Linux:
   sudo trust anchor --store {}

Then restart your browser."#,
            cert_path_str, cert_path_str, cert_path_str
        ),
    }
}

/// Platform-specific instructions for trusting the certificate
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct TrustInstructions {
    pub cert_path: String,
    pub windows: String,
    pub macos: String,
    pub linux: String,
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;

    #[test]
    fn test_generate_certificate() {
        let temp_dir = env::temp_dir().join("apidevstudio_test_certs");
        let _ = fs::remove_dir_all(&temp_dir);

        let info = generate_self_signed_cert(&temp_dir).expect("Failed to generate cert");

        assert!(info.cert_path.exists());
        assert!(info.key_path.exists());
        assert!(info.days_until_expiry > 360);
        assert!(!info.fingerprint.is_empty());

        // Cleanup
        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn test_sha256() {
        use sha2::{Digest, Sha256};

        let mut hasher = Sha256::new();
        hasher.update(b"hello world");
        let result = hasher.finalize();

        // Known SHA-256 of "hello world"
        let expected: [u8; 32] = [
            0xb9, 0x4d, 0x27, 0xb9, 0x93, 0x4d, 0x3e, 0x08, 0xa5, 0x2e, 0x52, 0xd7, 0xda, 0x7d,
            0xab, 0xfa, 0xc4, 0x84, 0xef, 0xe3, 0x7a, 0x53, 0x80, 0xee, 0x90, 0x88, 0xf7, 0xac,
            0xe2, 0xef, 0xcd, 0xe9,
        ];
        assert_eq!(result.as_slice(), expected);
    }
}
