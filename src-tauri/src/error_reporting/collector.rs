use apidevstudio_core::error_reporting::*;
use apidevstudio_core::{Database, LocalDatabase};
use std::sync::Arc;

pub struct StateCollector {
    db: Arc<Database>,
    local_db: Arc<LocalDatabase>,
    uptime_seconds: Option<u64>,
    server_manager: Option<crate::ServerManager>,
}

impl StateCollector {
    pub fn new(db: Arc<Database>, local_db: Arc<LocalDatabase>) -> Self {
        Self {
            db,
            local_db,
            uptime_seconds: None,
            server_manager: None,
        }
    }

    /// Create collector with uptime tracking
    pub fn with_uptime(mut self, uptime_seconds: u64) -> Self {
        self.uptime_seconds = Some(uptime_seconds);
        self
    }

    /// Create collector with server manager for server diagnostics
    pub fn with_server_manager(mut self, server_manager: crate::ServerManager) -> Self {
        self.server_manager = Some(server_manager);
        self
    }

    pub fn collect_app_metadata(&self) -> AppMetadata {
        AppMetadata {
            version: env!("CARGO_PKG_VERSION").to_string(),
            versions: Versions {
                gui: env!("CARGO_PKG_VERSION").to_string(),
                // CLI version from crates/cli/Cargo.toml - keep in sync manually
                cli: "0.1.4".to_string(),
                core: apidevstudio_core::VERSION.to_string(),
            },
            build: BuildInfo {
                mode: if cfg!(debug_assertions) {
                    "debug".to_string()
                } else {
                    "release".to_string()
                },
                commit_hash: option_env!("GIT_HASH").map(|s| s.to_string()),
                build_date: option_env!("BUILD_DATE").map(|s| s.to_string()),
            },
            platform: PlatformInfo {
                os: std::env::consts::OS.to_string(),
                os_version: Self::get_os_version(),
                arch: std::env::consts::ARCH.to_string(),
            },
            uptime_seconds: self.uptime_seconds.unwrap_or(0),
            installation_path: std::env::current_exe()
                .ok()
                .and_then(|p| p.to_str().map(|s| s.to_string()))
                .unwrap_or_default(),
        }
    }

    pub fn collect_application_state(&self, developer_mode: bool) -> ApplicationState {
        let projects = self
            .db
            .get_all_projects()
            .unwrap_or_default()
            .into_iter()
            .map(|p| {
                let endpoint_count = self
                    .db
                    .get_endpoints(&p.id)
                    .map(|endpoints| endpoints.len())
                    .unwrap_or(0);

                let request_count = self
                    .local_db
                    .get_requests(&p.id, Default::default())
                    .map(|requests| requests.len())
                    .unwrap_or(0);

                ProjectSummary {
                    id: p.id.clone(),
                    name: if developer_mode {
                        p.name.clone()
                    } else {
                        format!("Project {}", &p.id[..8])
                    },
                    port: p.port,
                    is_running: p.is_running,
                    endpoint_count,
                    request_count,
                    settings: std::collections::HashMap::new(), // Simplified
                }
            })
            .collect();

        // Get running servers from ServerManager
        let servers = if let Some(ref manager) = self.server_manager {
            manager
                .get_running_servers()
                .into_iter()
                .map(|(project_id, port, _https)| ServerStatus {
                    project_id,
                    port,
                    is_running: true,
                    pid: None,            // Not tracked
                    uptime_seconds: None, // Not tracked
                    last_error: None,
                })
                .collect()
        } else {
            vec![]
        };

        ApplicationState {
            projects,
            active_project: None,   // Not tracked - would need UI state
            current_endpoint: None, // Not tracked - would need UI state
            app_settings: self.collect_app_settings(developer_mode),
            servers,
        }
    }

    pub fn collect_app_settings(&self, developer_mode: bool) -> AppSettingsSummary {
        let settings = self.db.get_settings().unwrap_or_default();
        AppSettingsSummary {
            theme: settings.theme,
            default_port: settings.default_port,
            close_to_tray: settings.close_to_tray,
            minimize_on_start: settings.minimize_on_start,
            autostart: settings.start_on_boot,
            license_tier: if settings.license_status == "pro" {
                Some("pro".to_string())
            } else {
                None
            },
            developer_mode,
        }
    }

    pub fn collect_http_activity(&self) -> HttpActivity {
        // Get last 10 requests from local_db
        let recent_requests = self
            .local_db
            .get_all_requests(10)
            .unwrap_or_default()
            .into_iter()
            .map(|req| HttpRequest {
                method: req.method,
                path: req.path,
                status: req.status_code,
                duration_ms: req.duration,
                endpoint_id: req.endpoint_id,
                is_recording: false, // Default - not tracked in base Request model
                timestamp: req.timestamp,
            })
            .collect();

        HttpActivity {
            recent_requests,
            recent_responses: vec![], // Not separately tracked
        }
    }

    pub fn collect_diagnostics(&self, developer_mode: bool) -> SystemDiagnostics {
        SystemDiagnostics {
            database: self.collect_database_diagnostics(),
            filesystem: self.collect_filesystem_diagnostics(),
            network: self.collect_network_diagnostics(),
            performance: if developer_mode {
                Some(self.collect_performance_diagnostics())
            } else {
                None
            },
        }
    }

    fn collect_database_diagnostics(&self) -> DatabaseDiagnostics {
        use std::collections::HashMap;

        // Get database file sizes
        let project_db_size = apidevstudio_core::db::get_db_path()
            .ok()
            .and_then(|p| std::fs::metadata(p).ok())
            .map(|m| m.len())
            .unwrap_or(0);

        let local_db_size = apidevstudio_core::db::get_local_db_path()
            .ok()
            .and_then(|p| std::fs::metadata(p).ok())
            .map(|m| m.len())
            .unwrap_or(0);

        // Count rows in main tables
        let mut table_counts = HashMap::new();

        // Project DB tables
        if let Ok(count) = self.db.get_all_projects().map(|p| p.len()) {
            table_counts.insert("projects".to_string(), count);
        }

        // Local DB tables - count all requests
        if let Ok(all_projects) = self.db.get_all_projects() {
            let total_requests: usize = all_projects
                .iter()
                .filter_map(|p| {
                    self.local_db
                        .get_requests(&p.id, Default::default())
                        .ok()
                        .map(|reqs| reqs.len())
                })
                .sum();
            table_counts.insert("requests".to_string(), total_requests);
        }

        // Check database integrity
        let integrity_ok = self.db.check_integrity().unwrap_or(false);

        DatabaseDiagnostics {
            project_db_size_bytes: project_db_size,
            local_db_size_bytes: local_db_size,
            table_counts,
            integrity_ok,
            lock_status: "free".to_string(), // SQLite doesn't expose lock status easily
            waiting_operations: None,
        }
    }

    fn collect_filesystem_diagnostics(&self) -> FilesystemDiagnostics {
        use std::path::PathBuf;

        // Get app data directory
        let app_data_dir = apidevstudio_core::db::get_db_path()
            .ok()
            .and_then(|p| p.parent().map(|pp| pp.to_path_buf()))
            .unwrap_or_else(|| PathBuf::from("."));

        let project_directory = app_data_dir.to_str().unwrap_or("").to_string();

        // Test read/write permissions
        let can_read = app_data_dir.exists() && app_data_dir.is_dir();
        let can_write = std::fs::metadata(&app_data_dir)
            .map(|m| !m.permissions().readonly())
            .unwrap_or(false);

        // Get available disk space using sysinfo
        let disk_space = Self::get_available_disk_space(&app_data_dir);

        FilesystemDiagnostics {
            project_directory,
            can_read,
            can_write,
            disk_space_available_bytes: disk_space,
        }
    }

    fn get_available_disk_space(path: &std::path::Path) -> u64 {
        // Use platform-specific APIs to get disk space
        #[cfg(target_os = "windows")]
        {
            use std::ffi::OsStr;
            use std::os::windows::ffi::OsStrExt;

            let path_wide: Vec<u16> = OsStr::new(path.to_str().unwrap_or("C:\\"))
                .encode_wide()
                .chain(std::iter::once(0))
                .collect();

            unsafe {
                let mut free_bytes = 0u64;
                let result = winapi::um::fileapi::GetDiskFreeSpaceExW(
                    path_wide.as_ptr(),
                    &mut free_bytes as *mut u64 as *mut _,
                    std::ptr::null_mut(),
                    std::ptr::null_mut(),
                );
                if result != 0 {
                    return free_bytes;
                }
            }
        }

        #[cfg(target_os = "linux")]
        {
            use std::ffi::CString;
            use std::mem;

            let path_cstr = CString::new(path.to_str().unwrap_or("/")).unwrap();
            unsafe {
                let mut stat: libc::statvfs = mem::zeroed();
                if libc::statvfs(path_cstr.as_ptr(), &mut stat) == 0 {
                    return (stat.f_bavail as u64) * (stat.f_bsize as u64);
                }
            }
        }

        #[cfg(target_os = "macos")]
        {
            use std::ffi::CString;
            use std::mem;

            let path_cstr = CString::new(path.to_str().unwrap_or("/")).unwrap();
            unsafe {
                let mut stat: libc::statvfs = mem::zeroed();
                if libc::statvfs(path_cstr.as_ptr(), &mut stat) == 0 {
                    return (stat.f_bavail as u64) * (stat.f_bsize as u64);
                }
            }
        }

        0 // Fallback if all else fails
    }

    fn collect_network_diagnostics(&self) -> NetworkDiagnostics {
        let mut ports_in_use = Vec::new();
        let mut port_conflicts = Vec::new();

        // Get all projects once (avoid N+1 query)
        if let Ok(projects) = self.db.get_all_projects() {
            // Collect running ports
            for project in &projects {
                if project.is_running {
                    ports_in_use.push(project.port);
                }
            }

            // Check for port conflicts (multiple projects with same port)
            for project in &projects {
                let conflicts: Vec<_> = projects
                    .iter()
                    .filter(|p| p.port == project.port && p.id != project.id)
                    .collect();

                if !conflicts.is_empty() {
                    port_conflicts.push(PortConflict {
                        port: project.port,
                        project_id: project.id.clone(),
                    });
                }
            }
        }

        NetworkDiagnostics {
            ports_in_use,
            port_conflicts,
        }
    }

    fn collect_performance_diagnostics(&self) -> PerformanceDiagnostics {
        PerformanceDiagnostics {
            memory_usage_bytes: None,
            cpu_usage_percent: None,
            slow_operations: vec![],
        }
    }

    fn get_os_version() -> String {
        #[cfg(target_os = "macos")]
        {
            std::process::Command::new("sw_vers")
                .arg("-productVersion")
                .output()
                .ok()
                .and_then(|o| String::from_utf8(o.stdout).ok())
                .map(|s| format!("macOS {}", s.trim()))
                .unwrap_or_else(|| "macOS (unknown version)".to_string())
        }
        #[cfg(target_os = "windows")]
        {
            // Windows version from environment or registry
            std::env::var("OS").unwrap_or_else(|_| "Windows".to_string())
        }
        #[cfg(target_os = "linux")]
        {
            std::fs::read_to_string("/etc/os-release")
                .ok()
                .and_then(|content| {
                    content
                        .lines()
                        .find(|line| line.starts_with("PRETTY_NAME="))
                        .map(|line| {
                            line.trim_start_matches("PRETTY_NAME=")
                                .trim_matches('"')
                                .to_string()
                        })
                })
                .unwrap_or_else(|| "Linux (unknown distro)".to_string())
        }
        #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
        {
            "Unknown OS".to_string()
        }
    }
}
