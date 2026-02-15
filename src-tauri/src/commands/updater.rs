use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tauri_plugin_updater::UpdaterExt;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateInfo {
    pub version: String,
    pub current_version: String,
    pub body: Option<String>,
    pub date: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateStatus {
    pub available: bool,
    pub info: Option<UpdateInfo>,
    pub downloaded: bool,
    pub error: Option<String>,
}

#[tauri::command]
pub async fn check_for_updates(app: AppHandle) -> Result<UpdateStatus, String> {
    let updater = app.updater().map_err(|e| e.to_string())?;

    match updater.check().await {
        Ok(Some(update)) => Ok(UpdateStatus {
            available: true,
            info: Some(UpdateInfo {
                version: update.version.clone(),
                current_version: update.current_version.clone(),
                body: update.body.clone(),
                date: update.date.map(|d| d.to_string()),
            }),
            downloaded: false,
            error: None,
        }),
        Ok(None) => Ok(UpdateStatus {
            available: false,
            info: None,
            downloaded: false,
            error: None,
        }),
        Err(e) => Ok(UpdateStatus {
            available: false,
            info: None,
            downloaded: false,
            error: Some(e.to_string()),
        }),
    }
}

#[tauri::command]
pub async fn download_update(app: AppHandle) -> Result<bool, String> {
    let updater = app.updater().map_err(|e| e.to_string())?;

    match updater.check().await {
        Ok(Some(update)) => {
            // Download the update
            let mut downloaded = 0;
            update
                .download(
                    |chunk_length, content_length| {
                        downloaded += chunk_length;
                        log::info!("Downloaded {} of {:?}", downloaded, content_length);
                    },
                    || {
                        log::info!("Download finished");
                    },
                )
                .await
                .map_err(|e| e.to_string())?;

            Ok(true)
        }
        Ok(None) => Err("No update available".to_string()),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let updater = app.updater().map_err(|e| e.to_string())?;

    match updater.check().await {
        Ok(Some(update)) => {
            // Download if needed and install
            let mut downloaded = 0;
            update
                .download_and_install(
                    |chunk_length, content_length| {
                        downloaded += chunk_length;
                        log::info!("Downloaded {} of {:?}", downloaded, content_length);
                    },
                    || {
                        log::info!("Download finished, installing...");
                    },
                )
                .await
                .map_err(|e| e.to_string())?;

            Ok(())
        }
        Ok(None) => Err("No update available".to_string()),
        Err(e) => Err(e.to_string()),
    }
}
