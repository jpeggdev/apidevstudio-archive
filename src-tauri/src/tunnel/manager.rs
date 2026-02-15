use parking_lot::Mutex;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum TunnelProvider {
    Cloudflared,
    Ngrok,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TunnelInfo {
    pub provider: TunnelProvider,
    pub public_url: String,
    pub local_port: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DetectedTunnels {
    pub cloudflared: Option<String>, // path if found
    pub ngrok: Option<String>,       // path if found
}

/// Manages active tunnel processes
///
/// Lock ordering: Always acquire `processes` before `tunnels` to prevent deadlocks.
/// Both `stop_tunnel` and `stop_all` follow this ordering.
/// `start_tunnel` acquires each lock in separate scopes (non-overlapping).
pub struct TunnelManager {
    /// Map of project_id -> tunnel child process
    /// Lock ordering: acquire BEFORE `tunnels`
    processes: Mutex<HashMap<String, Child>>,
    /// Map of project_id -> tunnel info
    /// Lock ordering: acquire AFTER `processes`
    tunnels: Mutex<HashMap<String, TunnelInfo>>,
}

impl TunnelManager {
    pub fn new() -> Self {
        Self {
            processes: Mutex::new(HashMap::new()),
            tunnels: Mutex::new(HashMap::new()),
        }
    }

    /// Detect available tunnel binaries in PATH
    pub fn detect_tunnels(&self) -> DetectedTunnels {
        DetectedTunnels {
            cloudflared: Self::find_in_path("cloudflared"),
            ngrok: Self::find_in_path("ngrok"),
        }
    }

    /// Check if a binary exists in PATH
    fn find_in_path(binary: &str) -> Option<String> {
        #[cfg(target_os = "windows")]
        let search_name = if binary.ends_with(".exe") {
            binary.to_string()
        } else {
            format!("{}.exe", binary)
        };

        #[cfg(not(target_os = "windows"))]
        let search_name = binary;

        if let Ok(output) = Command::new("where").arg(&search_name).output() {
            if output.status.success() {
                let path = String::from_utf8_lossy(&output.stdout);
                return path.lines().next().map(|s| s.trim().to_string());
            }
        }

        // Fallback for Unix-like systems
        #[cfg(not(target_os = "windows"))]
        if let Ok(output) = Command::new("which").arg(search_name).output() {
            if output.status.success() {
                let path = String::from_utf8_lossy(&output.stdout);
                return Some(path.trim().to_string());
            }
        }

        None
    }

    /// Start a tunnel for a project
    ///
    /// Security: Only executes binaries found in PATH via `which`/`where`, or the
    /// downloaded cloudflared binary from our managed location (passed as `downloaded_cloudflared_path`).
    /// User-provided arbitrary binary paths are NOT accepted.
    pub async fn start_tunnel(
        &self,
        project_id: &str,
        port: u16,
        provider: TunnelProvider,
        downloaded_cloudflared_path: Option<&str>,
    ) -> Result<TunnelInfo, String> {
        // Check if already running
        {
            let tunnels = self.tunnels.lock();
            if tunnels.contains_key(project_id) {
                return Err("Tunnel already running for this project".to_string());
            }
        }

        // Determine the binary path - only from PATH detection or our downloaded location
        let detected = self.detect_tunnels();
        let binary = match provider {
            TunnelProvider::Cloudflared => {
                // First try PATH, then fall back to downloaded binary
                detected
                    .cloudflared
                    .or_else(|| downloaded_cloudflared_path.map(|s| s.to_string()))
                    .ok_or("cloudflared not found. Install it or use the Download button.")?
            }
            TunnelProvider::Ngrok => {
                // ngrok is only detected from PATH, no auto-download support
                detected
                    .ngrok
                    .ok_or("ngrok not found in PATH. Install ngrok and ensure it's in your PATH.")?
            }
        };

        // Build the command
        let mut cmd = Command::new(&binary);

        match provider {
            TunnelProvider::Cloudflared => {
                cmd.args(["tunnel", "--url", &format!("http://localhost:{}", port)]);
            }
            TunnelProvider::Ngrok => {
                cmd.args(["http", &port.to_string()]);
            }
        }

        cmd.stdout(Stdio::piped()).stderr(Stdio::piped());

        // Spawn the process
        let mut child = cmd
            .spawn()
            .map_err(|e| format!("Failed to start tunnel: {}", e))?;

        // Parse the public URL from output
        let public_url = match provider {
            TunnelProvider::Cloudflared => Self::parse_cloudflared_url(&mut child)?,
            TunnelProvider::Ngrok => {
                // ngrok needs a moment to start, then we query its API
                tokio::time::sleep(std::time::Duration::from_secs(2)).await;
                Self::get_ngrok_url()?
            }
        };

        let info = TunnelInfo {
            provider,
            public_url,
            local_port: port,
        };

        // Store the process and info
        {
            let mut processes = self.processes.lock();
            processes.insert(project_id.to_string(), child);
        }
        {
            let mut tunnels = self.tunnels.lock();
            tunnels.insert(project_id.to_string(), info.clone());
        }

        Ok(info)
    }

    /// Parse cloudflared output to find the public URL
    fn parse_cloudflared_url(child: &mut Child) -> Result<String, String> {
        let stderr = child.stderr.take().ok_or("Failed to capture stderr")?;

        let reader = BufReader::new(stderr);
        let url_regex = Regex::new(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com")
            .map_err(|e| format!("Regex error: {}", e))?;

        // Read lines with a timeout
        for line in reader.lines().take(50) {
            match line {
                Ok(text) => {
                    if let Some(mat) = url_regex.find(&text) {
                        return Ok(mat.as_str().to_string());
                    }
                }
                Err(e) => {
                    log::warn!("Error reading cloudflared output: {}", e);
                }
            }
        }

        Err("Could not find tunnel URL in cloudflared output".to_string())
    }

    /// Query ngrok's local API to get the public URL
    fn get_ngrok_url() -> Result<String, String> {
        let response = reqwest::blocking::get("http://localhost:4040/api/tunnels")
            .map_err(|e| format!("Failed to query ngrok API: {}", e))?;

        let json: serde_json::Value = response
            .json()
            .map_err(|e| format!("Failed to parse ngrok response: {}", e))?;

        json["tunnels"][0]["public_url"]
            .as_str()
            .map(|s| s.to_string())
            .ok_or("No tunnels found in ngrok response".to_string())
    }

    /// Stop a tunnel for a project
    pub fn stop_tunnel(&self, project_id: &str) -> Result<(), String> {
        let mut processes = self.processes.lock();
        let mut tunnels = self.tunnels.lock();

        if let Some(mut child) = processes.remove(project_id) {
            child
                .kill()
                .map_err(|e| format!("Failed to kill tunnel: {}", e))?;
            child.wait().ok(); // Clean up zombie process
        }

        tunnels.remove(project_id);
        Ok(())
    }

    /// Get tunnel info for a project
    pub fn get_tunnel(&self, project_id: &str) -> Option<TunnelInfo> {
        let tunnels = self.tunnels.lock();
        tunnels.get(project_id).cloned()
    }

    /// Check if a tunnel is running for a project
    pub fn is_tunnel_running(&self, project_id: &str) -> bool {
        let tunnels = self.tunnels.lock();
        tunnels.contains_key(project_id)
    }

    /// Stop all tunnels (called on app exit)
    pub fn stop_all(&self) {
        let mut processes = self.processes.lock();
        let mut tunnels = self.tunnels.lock();

        for (_, mut child) in processes.drain() {
            let _ = child.kill();
            let _ = child.wait();
        }

        tunnels.clear();
    }
}

impl Drop for TunnelManager {
    fn drop(&mut self) {
        self.stop_all();
    }
}
