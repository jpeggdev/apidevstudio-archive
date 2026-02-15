use apidevstudio_core::models::{LicenseActivationResponse, LicenseInfo};
use apidevstudio_core::Database;
use serde::{Deserialize, Serialize};
use tauri::State;

const LICENSE_API_URL: &str = "https://apidevstudio-license.jeff-pegg.workers.dev";

/// Response from /license/check endpoint
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LicenseCheckResponse {
    pub status: String, // "none" | "pending" | "active"
    pub license: Option<LicenseCheckLicense>,
    pub message: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LicenseCheckLicense {
    pub key: String,
    pub email: String,
    pub activated_at: String,
}

#[derive(Debug, Serialize)]
struct ActivateByKeyRequest {
    key: String,
    machine_id: String,
    machine_name: Option<String>,
    app_version: Option<String>,
    os: Option<String>,
}

#[derive(Debug, Serialize)]
struct ActivateByEmailRequest {
    email: String,
    machine_id: String,
    machine_name: Option<String>,
    app_version: Option<String>,
    os: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ApiResponse {
    success: bool,
    license: Option<ApiLicense>,
    error: Option<String>,
    message: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ApiLicense {
    key: String,
    email: String,
    activated_at: String,
}

/// Get current license information
#[tauri::command]
pub async fn get_license_info(db: State<'_, Database>) -> Result<LicenseInfo, String> {
    db.get_license_info().map_err(|e| e.to_string())
}

/// Get or create machine ID
#[tauri::command]
pub async fn get_machine_id(db: State<'_, Database>) -> Result<String, String> {
    db.get_or_create_machine_id().map_err(|e| e.to_string())
}

/// Activate license by key
#[tauri::command]
pub async fn activate_license_by_key(
    db: State<'_, Database>,
    key: String,
) -> Result<LicenseActivationResponse, String> {
    let machine_id = db.get_or_create_machine_id().map_err(|e| e.to_string())?;

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|e| e.to_string())?;
    let request_body = ActivateByKeyRequest {
        key: key.to_uppercase(),
        machine_id,
        machine_name: hostname::get().ok().and_then(|h| h.into_string().ok()),
        app_version: Some(env!("CARGO_PKG_VERSION").to_string()),
        os: Some(std::env::consts::OS.to_string()),
    };

    let response = client
        .post(format!("{}/activate/key", LICENSE_API_URL))
        .json(&request_body)
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    let api_response: ApiResponse = response
        .json()
        .await
        .map_err(|e| format!("Invalid response: {}", e))?;

    if api_response.success {
        if let Some(license) = api_response.license {
            // Save to local database
            db.save_license(&license.key, &license.email, &license.activated_at)
                .map_err(|e| e.to_string())?;

            return Ok(LicenseActivationResponse {
                success: true,
                license: Some(apidevstudio_core::models::LicenseData {
                    key: license.key,
                    email: license.email,
                    activated_at: license.activated_at,
                }),
                error: None,
                message: Some("License activated successfully".to_string()),
            });
        }
    }

    Ok(LicenseActivationResponse {
        success: false,
        license: None,
        error: api_response.error,
        message: api_response.message,
    })
}

/// Request email verification for license activation
#[tauri::command]
pub async fn activate_license_by_email(
    db: State<'_, Database>,
    email: String,
) -> Result<LicenseActivationResponse, String> {
    let machine_id = db.get_or_create_machine_id().map_err(|e| e.to_string())?;

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|e| e.to_string())?;
    let request_body = ActivateByEmailRequest {
        email,
        machine_id,
        machine_name: hostname::get().ok().and_then(|h| h.into_string().ok()),
        app_version: Some(env!("CARGO_PKG_VERSION").to_string()),
        os: Some(std::env::consts::OS.to_string()),
    };

    let response = client
        .post(format!("{}/activate/email", LICENSE_API_URL))
        .json(&request_body)
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    let api_response: ApiResponse = response
        .json()
        .await
        .map_err(|e| format!("Invalid response: {}", e))?;

    Ok(LicenseActivationResponse {
        success: api_response.success,
        license: None,
        error: api_response.error,
        message: api_response.message,
    })
}

/// Clear license (for testing - debug builds only)
#[cfg(debug_assertions)]
#[tauri::command]
pub async fn clear_license(db: State<'_, Database>) -> Result<LicenseInfo, String> {
    db.clear_license().map_err(|e| e.to_string())
}

/// Check license status by email (for polling)
/// Returns: { status: "none" | "pending" | "active", license?: {...} }
#[tauri::command]
pub async fn check_license_status(
    db: State<'_, Database>,
    email: String,
) -> Result<LicenseCheckResponse, String> {
    let machine_id = db.get_or_create_machine_id().map_err(|e| e.to_string())?;

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|e| e.to_string())?;

    let response = client
        .post(format!("{}/license/check", LICENSE_API_URL))
        .json(&serde_json::json!({
            "email": email,
            "machine_id": machine_id
        }))
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    let check_response: LicenseCheckResponse = response
        .json()
        .await
        .map_err(|e| format!("Invalid response: {}", e))?;

    // If active, save the license locally
    if check_response.status == "active" {
        if let Some(ref license) = check_response.license {
            db.save_license(&license.key, &license.email, &license.activated_at)
                .map_err(|e| e.to_string())?;
        }
    }

    Ok(check_response)
}
