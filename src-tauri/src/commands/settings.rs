use apidevstudio_core::models::{AppSettings, UpdateSettingsData};
use apidevstudio_core::Database;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_autostart::AutoLaunchManager;

#[tauri::command]
pub async fn get_settings(db: State<'_, Database>) -> Result<AppSettings, String> {
    db.get_settings().map_err(Into::into)
}

#[tauri::command]
pub async fn update_settings(
    db: State<'_, Database>,
    data: UpdateSettingsData,
) -> Result<AppSettings, String> {
    db.update_settings(data).map_err(Into::into)
}

#[tauri::command]
pub async fn set_start_on_boot(
    app: AppHandle,
    db: State<'_, Database>,
    enabled: bool,
) -> Result<AppSettings, String> {
    // Update the autostart setting via the plugin
    let autostart_manager = app.state::<AutoLaunchManager>();

    if enabled {
        autostart_manager.enable().map_err(|e| e.to_string())?;
    } else {
        autostart_manager.disable().map_err(|e| e.to_string())?;
    }

    // Update the database setting
    db.update_settings(UpdateSettingsData {
        start_on_boot: Some(enabled),
        ..Default::default()
    })
    .map_err(Into::into)
}

#[tauri::command]
pub async fn get_start_on_boot_status(app: AppHandle) -> Result<bool, String> {
    let autostart_manager = app.state::<AutoLaunchManager>();
    autostart_manager.is_enabled().map_err(|e| e.to_string())
}
