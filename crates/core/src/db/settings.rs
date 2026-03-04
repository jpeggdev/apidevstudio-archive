use super::{Database, DbError};
use crate::models::{AppSettings, LicenseInfo, LicenseLimits, UpdateSettingsData};
use chrono::Utc;
use rusqlite::params;
use uuid::Uuid;

impl Database {
    pub fn get_settings(&self) -> Result<AppSettings, DbError> {
        let conn = self.conn.lock().unwrap();

        let mut stmt = conn.prepare(
            "SELECT theme, default_port, close_to_tray, minimize_on_start,
                    COALESCE(scrollbar_always_visible, 0), COALESCE(confirm_before_delete, 1),
                    COALESCE(animations_enabled, 1),
                    COALESCE(check_updates_on_launch, 1), COALESCE(auto_download_updates, 1),
                    COALESCE(auto_install_updates, 0), COALESCE(start_on_boot, 0),
                    COALESCE(mcp_port, 3100), COALESCE(mcp_auto_start, 0), COALESCE(mcp_logging_mode, 'rolling'),
                    license_key, license_email, COALESCE(license_status, 'free'), license_activated_at, machine_id,
                    COALESCE(developer_mode, 0), COALESCE(error_reporting_enabled, 1),
                    COALESCE(dark_color_scheme, 'nord'), COALESCE(light_color_scheme, 'warm-sand'),
                    COALESCE(adaptive_time_enabled, 0), COALESCE(adaptive_battery_enabled, 0)
             FROM app_settings WHERE id = 1"
        )?;

        let settings = stmt
            .query_row([], |row| {
                let theme: String = row.get(0)?;
                let default_port: u16 = row.get(1)?;
                let close_to_tray: i32 = row.get(2)?;
                let minimize_on_start: i32 = row.get(3)?;
                let scrollbar_always_visible: i32 = row.get(4)?;
                let confirm_before_delete: i32 = row.get(5)?;
                let animations_enabled: i32 = row.get(6)?;
                let check_updates_on_launch: i32 = row.get(7)?;
                let auto_download_updates: i32 = row.get(8)?;
                let auto_install_updates: i32 = row.get(9)?;
                let start_on_boot: i32 = row.get(10)?;
                let mcp_port: u16 = row.get(11)?;
                let mcp_auto_start: i32 = row.get(12)?;
                let mcp_logging_mode: String = row.get(13)?;
                let license_key: Option<String> = row.get(14)?;
                let license_email: Option<String> = row.get(15)?;
                let license_status: String = row.get(16)?;
                let license_activated_at: Option<String> = row.get(17)?;
                let machine_id: Option<String> = row.get(18)?;
                let developer_mode: i32 = row.get(19)?;
                let error_reporting_enabled: i32 = row.get(20)?;
                let dark_color_scheme: String = row.get(21)?;
                let light_color_scheme: String = row.get(22)?;
                let adaptive_time_enabled: i32 = row.get(23)?;
                let adaptive_battery_enabled: i32 = row.get(24)?;

                Ok(AppSettings {
                    theme,
                    default_port,
                    close_to_tray: close_to_tray != 0,
                    minimize_on_start: minimize_on_start != 0,
                    scrollbar_always_visible: scrollbar_always_visible != 0,
                    confirm_before_delete: confirm_before_delete != 0,
                    animations_enabled: animations_enabled != 0,
                    check_updates_on_launch: check_updates_on_launch != 0,
                    auto_download_updates: auto_download_updates != 0,
                    auto_install_updates: auto_install_updates != 0,
                    start_on_boot: start_on_boot != 0,
                    mcp_port,
                    mcp_auto_start: mcp_auto_start != 0,
                    mcp_logging_mode,
                    license_key,
                    license_email,
                    license_status,
                    license_activated_at,
                    machine_id,
                    developer_mode: developer_mode != 0,
                    error_reporting_enabled: error_reporting_enabled != 0,
                    dark_color_scheme,
                    light_color_scheme,
                    adaptive_time_enabled: adaptive_time_enabled != 0,
                    adaptive_battery_enabled: adaptive_battery_enabled != 0,
                })
            })
            .unwrap_or_else(|_| AppSettings::default());

        Ok(settings)
    }

    /// Get or create a unique machine ID for this installation
    pub fn get_or_create_machine_id(&self) -> Result<String, DbError> {
        let conn = self.conn.lock().unwrap();

        // Check if machine_id already exists
        let existing: Option<String> = conn
            .query_row(
                "SELECT machine_id FROM app_settings WHERE id = 1",
                [],
                |row| row.get(0),
            )
            .ok();

        if let Some(Some(id)) = Some(existing) {
            if !id.is_empty() {
                return Ok(id);
            }
        }

        // Generate new machine ID
        let machine_id = Uuid::new_v4().to_string();
        let updated_at = Utc::now().to_rfc3339();

        conn.execute(
            "UPDATE app_settings SET machine_id = ?1, updated_at = ?2 WHERE id = 1",
            params![&machine_id, &updated_at],
        )?;

        Ok(machine_id)
    }

    /// Get license info for the frontend
    pub fn get_license_info(&self) -> Result<LicenseInfo, DbError> {
        let settings = self.get_settings()?;
        let machine_id = self.get_or_create_machine_id()?;

        let limits = if settings.license_status == "pro" {
            LicenseLimits::pro()
        } else {
            LicenseLimits::free()
        };

        Ok(LicenseInfo {
            status: settings.license_status,
            key: settings.license_key,
            email: settings.license_email,
            activated_at: settings.license_activated_at,
            machine_id,
            limits,
        })
    }

    /// Save license after successful activation
    pub fn save_license(
        &self,
        key: &str,
        email: &str,
        activated_at: &str,
    ) -> Result<LicenseInfo, DbError> {
        let conn = self.conn.lock().unwrap();
        let updated_at = Utc::now().to_rfc3339();

        conn.execute(
            "UPDATE app_settings SET license_key = ?1, license_email = ?2, license_status = 'pro',
             license_activated_at = ?3, updated_at = ?4 WHERE id = 1",
            params![key, email, activated_at, &updated_at],
        )?;

        drop(conn);
        self.get_license_info()
    }

    /// Clear license (for testing or deactivation)
    pub fn clear_license(&self) -> Result<LicenseInfo, DbError> {
        let conn = self.conn.lock().unwrap();
        let updated_at = Utc::now().to_rfc3339();

        conn.execute(
            "UPDATE app_settings SET license_key = NULL, license_email = NULL, license_status = 'free',
             license_activated_at = NULL, updated_at = ?1 WHERE id = 1",
            params![&updated_at]
        )?;

        drop(conn);
        self.get_license_info()
    }

    pub fn update_settings(&self, data: UpdateSettingsData) -> Result<AppSettings, DbError> {
        let conn = self.conn.lock().unwrap();
        let updated_at = Utc::now().to_rfc3339();

        if let Some(theme) = &data.theme {
            // Validate theme to known values
            const VALID_THEMES: &[&str] = &["dark", "light", "system"];
            if !VALID_THEMES.contains(&theme.as_str()) {
                return Err(DbError::InvalidInput(format!(
                    "Invalid theme '{}'. Must be one of: dark, light, system",
                    theme
                )));
            }
            conn.execute(
                "UPDATE app_settings SET theme = ?1, updated_at = ?2 WHERE id = 1",
                params![theme, &updated_at],
            )?;
        }

        if let Some(default_port) = data.default_port {
            conn.execute(
                "UPDATE app_settings SET default_port = ?1, updated_at = ?2 WHERE id = 1",
                params![default_port, &updated_at],
            )?;
        }

        if let Some(close_to_tray) = data.close_to_tray {
            conn.execute(
                "UPDATE app_settings SET close_to_tray = ?1, updated_at = ?2 WHERE id = 1",
                params![close_to_tray as i32, &updated_at],
            )?;
        }

        if let Some(minimize_on_start) = data.minimize_on_start {
            conn.execute(
                "UPDATE app_settings SET minimize_on_start = ?1, updated_at = ?2 WHERE id = 1",
                params![minimize_on_start as i32, &updated_at],
            )?;
        }

        if let Some(scrollbar_always_visible) = data.scrollbar_always_visible {
            conn.execute(
                "UPDATE app_settings SET scrollbar_always_visible = ?1, updated_at = ?2 WHERE id = 1",
                params![scrollbar_always_visible as i32, &updated_at]
            )?;
        }

        if let Some(confirm_before_delete) = data.confirm_before_delete {
            conn.execute(
                "UPDATE app_settings SET confirm_before_delete = ?1, updated_at = ?2 WHERE id = 1",
                params![confirm_before_delete as i32, &updated_at],
            )?;
        }

        if let Some(mcp_port) = data.mcp_port {
            conn.execute(
                "UPDATE app_settings SET mcp_port = ?1, updated_at = ?2 WHERE id = 1",
                params![mcp_port, &updated_at],
            )?;
        }

        if let Some(mcp_auto_start) = data.mcp_auto_start {
            conn.execute(
                "UPDATE app_settings SET mcp_auto_start = ?1, updated_at = ?2 WHERE id = 1",
                params![mcp_auto_start as i32, &updated_at],
            )?;
        }

        if let Some(mcp_logging_mode) = &data.mcp_logging_mode {
            conn.execute(
                "UPDATE app_settings SET mcp_logging_mode = ?1, updated_at = ?2 WHERE id = 1",
                params![mcp_logging_mode, &updated_at],
            )?;
        }

        if let Some(animations_enabled) = data.animations_enabled {
            conn.execute(
                "UPDATE app_settings SET animations_enabled = ?1, updated_at = ?2 WHERE id = 1",
                params![animations_enabled as i32, &updated_at],
            )?;
        }

        if let Some(check_updates_on_launch) = data.check_updates_on_launch {
            conn.execute(
                "UPDATE app_settings SET check_updates_on_launch = ?1, updated_at = ?2 WHERE id = 1",
                params![check_updates_on_launch as i32, &updated_at]
            )?;
        }

        if let Some(auto_download_updates) = data.auto_download_updates {
            conn.execute(
                "UPDATE app_settings SET auto_download_updates = ?1, updated_at = ?2 WHERE id = 1",
                params![auto_download_updates as i32, &updated_at],
            )?;
        }

        if let Some(auto_install_updates) = data.auto_install_updates {
            conn.execute(
                "UPDATE app_settings SET auto_install_updates = ?1, updated_at = ?2 WHERE id = 1",
                params![auto_install_updates as i32, &updated_at],
            )?;
        }

        if let Some(start_on_boot) = data.start_on_boot {
            conn.execute(
                "UPDATE app_settings SET start_on_boot = ?1, updated_at = ?2 WHERE id = 1",
                params![start_on_boot as i32, &updated_at],
            )?;
        }

        if let Some(developer_mode) = data.developer_mode {
            conn.execute(
                "UPDATE app_settings SET developer_mode = ?1, updated_at = ?2 WHERE id = 1",
                params![developer_mode as i32, &updated_at],
            )?;
        }

        if let Some(error_reporting_enabled) = data.error_reporting_enabled {
            conn.execute(
                "UPDATE app_settings SET error_reporting_enabled = ?1, updated_at = ?2 WHERE id = 1",
                params![error_reporting_enabled as i32, &updated_at]
            )?;
        }

        if let Some(dark_color_scheme) = &data.dark_color_scheme {
            conn.execute(
                "UPDATE app_settings SET dark_color_scheme = ?1, updated_at = ?2 WHERE id = 1",
                params![dark_color_scheme, &updated_at],
            )?;
        }

        if let Some(light_color_scheme) = &data.light_color_scheme {
            conn.execute(
                "UPDATE app_settings SET light_color_scheme = ?1, updated_at = ?2 WHERE id = 1",
                params![light_color_scheme, &updated_at],
            )?;
        }

        if let Some(adaptive_time_enabled) = data.adaptive_time_enabled {
            conn.execute(
                "UPDATE app_settings SET adaptive_time_enabled = ?1, updated_at = ?2 WHERE id = 1",
                params![adaptive_time_enabled as i32, &updated_at],
            )?;
        }

        if let Some(adaptive_battery_enabled) = data.adaptive_battery_enabled {
            conn.execute(
                "UPDATE app_settings SET adaptive_battery_enabled = ?1, updated_at = ?2 WHERE id = 1",
                params![adaptive_battery_enabled as i32, &updated_at],
            )?;
        }

        drop(conn);
        self.get_settings()
    }
}
