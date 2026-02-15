use crate::tunnel::{
    download, get_cloudflared_path, is_cloudflared_downloaded as check_downloaded, DetectedTunnels,
    TunnelInfo, TunnelManager, TunnelProvider,
};
use apidevstudio_core::{validate_uuid, Database};
use tauri::{AppHandle, State};

#[tauri::command]
pub async fn detect_tunnel_binaries(
    tunnel_manager: State<'_, TunnelManager>,
) -> Result<DetectedTunnels, String> {
    Ok(tunnel_manager.detect_tunnels())
}

#[tauri::command]
pub async fn start_tunnel(
    db: State<'_, Database>,
    tunnel_manager: State<'_, TunnelManager>,
    app: AppHandle,
    project_id: String,
    port: u16,
    provider: TunnelProvider,
) -> Result<TunnelInfo, String> {
    validate_uuid(&project_id)?;

    // Check Pro license - Tunneling is a Pro feature
    let license_info = db.get_license_info().map_err(|e| e.to_string())?;
    if license_info.status != "pro" {
        return Err("Tunneling is a Pro feature. Upgrade to Pro to unlock.".to_string());
    }

    // For cloudflared, also check our downloaded copy as a fallback
    let downloaded_path = if provider == TunnelProvider::Cloudflared {
        get_cloudflared_path(&app)
            .ok()
            .filter(|p| p.exists())
            .map(|p| p.to_string_lossy().to_string())
    } else {
        None
    };

    tunnel_manager
        .start_tunnel(&project_id, port, provider, downloaded_path.as_deref())
        .await
}

#[tauri::command]
pub async fn stop_tunnel(
    tunnel_manager: State<'_, TunnelManager>,
    project_id: String,
) -> Result<(), String> {
    validate_uuid(&project_id)?;
    tunnel_manager.stop_tunnel(&project_id)
}

#[tauri::command]
pub async fn get_tunnel_status(
    tunnel_manager: State<'_, TunnelManager>,
    project_id: String,
) -> Result<Option<TunnelInfo>, String> {
    validate_uuid(&project_id)?;
    Ok(tunnel_manager.get_tunnel(&project_id))
}

#[tauri::command]
pub async fn is_cloudflared_downloaded(app: AppHandle) -> Result<bool, String> {
    check_downloaded(&app)
}

#[tauri::command]
pub async fn download_cloudflared(app: AppHandle) -> Result<String, String> {
    let path = download::download_cloudflared(&app).await?;
    Ok(path.to_string_lossy().to_string())
}
