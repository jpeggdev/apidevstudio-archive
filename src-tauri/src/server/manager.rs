//! Manages Axum HTTP servers for projects using the core library.

use apidevstudio_core::server::{AppState, Server, ServerHandle};
use apidevstudio_core::{suggest_port, validate_port, Database, LocalDatabase, PORT_MAX, PORT_MIN};
use parking_lot::Mutex;
use std::collections::HashMap;
use std::net::TcpListener;
use std::sync::Arc;
use tracing::info;

#[derive(Debug, Clone, serde::Serialize)]
pub struct ServerStartResult {
    pub port: u16,
    pub port_changed: bool,
    pub original_port: u16,
    /// Whether the server is using HTTPS
    pub https: bool,
    /// Full URL for the server (http:// or https://)
    pub url: String,
}

#[derive(Clone, Default)]
pub struct ServerManager {
    servers: Arc<Mutex<HashMap<String, RunningServer>>>,
}

struct RunningServer {
    handle: ServerHandle,
    state: Arc<AppState>,
    port: u16,
    https: bool,
    url: String,
}

impl ServerManager {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn is_port_available(port: u16) -> bool {
        TcpListener::bind(("127.0.0.1", port)).is_ok()
    }

    /// Find an available port starting from the given port.
    /// Only searches within the non-privileged port range (1024-65535).
    pub fn find_available_port(start_port: u16) -> Option<u16> {
        // Ensure we start from at least PORT_MIN
        let effective_start = start_port.max(PORT_MIN);
        // Calculate end port, ensuring we don't overflow and stay within valid range
        let end_port = effective_start.saturating_add(100).min(PORT_MAX);

        (effective_start..=end_port).find(|&p| Self::is_port_available(p))
    }

    /// Validate that a port is within the allowed range.
    /// Returns an error message if invalid.
    pub fn validate_port_range(port: u16) -> Result<(), String> {
        validate_port(port).map_err(|e| e.to_string())
    }

    pub fn get_running_port(&self, project_id: &str) -> Option<u16> {
        self.servers.lock().get(project_id).map(|s| s.port)
    }

    pub async fn start_server_async(
        &self,
        db: &Database,
        local_db: &LocalDatabase,
        project_id: String,
        requested_port: u16,
    ) -> Result<ServerStartResult, String> {
        // Return early if already running
        if let Some(server) = self.servers.lock().get(&project_id) {
            return Ok(ServerStartResult {
                port: server.port,
                port_changed: false,
                original_port: requested_port,
                https: server.https,
                url: server.url.clone(),
            });
        }

        // Validate port is in non-privileged range
        if let Err(e) = validate_port(requested_port) {
            let suggested = suggest_port(requested_port);
            return Err(format!("{}. Suggested port: {}", e, suggested));
        }

        // Find available port
        let actual_port = if Self::is_port_available(requested_port) {
            requested_port
        } else {
            Self::find_available_port(requested_port).ok_or_else(|| {
                let suggested = suggest_port(requested_port);
                format!(
                    "Port {} is in use. No available ports found in range {}-{}. Try port {}.",
                    requested_port,
                    requested_port,
                    requested_port.saturating_add(100).min(PORT_MAX),
                    suggested
                )
            })?
        };

        if actual_port != requested_port {
            db.update_project_port(&project_id, actual_port)
                .map_err(|e| format!("Failed to update project port: {e}"))?;
        }

        // Create and start server
        let mut server = Server::from_database(
            Arc::new(db.clone()),
            Arc::new(local_db.clone()),
            &project_id,
        )
        .map_err(|e| format!("Failed to create server: {e}"))?;
        server.set_port(actual_port);

        info!("Starting server for project {project_id} on port {actual_port}");

        let app_state = server.state();
        let handle = server
            .start()
            .await
            .map_err(|e| format!("Failed to start server: {e}"))?;
        let port = handle.port;
        let https = handle.https;
        let url = handle.url.clone();

        self.servers.lock().insert(
            project_id,
            RunningServer {
                handle,
                state: app_state,
                port,
                https,
                url: url.clone(),
            },
        );

        Ok(ServerStartResult {
            port,
            port_changed: port != requested_port,
            original_port: requested_port,
            https,
            url,
        })
    }

    pub fn stop_server(&self, project_id: &str) -> Result<(), String> {
        match self.servers.lock().remove(project_id) {
            Some(server) => {
                info!("Stopping server for project {project_id}");
                server.handle.shutdown();
                Ok(())
            }
            None => Err("Server not running for this project".to_string()),
        }
    }

    pub fn is_running(&self, project_id: &str) -> bool {
        self.servers.lock().contains_key(project_id)
    }

    /// Get a list of all running servers with their project IDs and ports
    pub fn get_running_servers(&self) -> Vec<(String, u16, bool)> {
        self.servers
            .lock()
            .iter()
            .map(|(project_id, server)| (project_id.clone(), server.port, server.https))
            .collect()
    }

    pub fn stop_all(&self) -> Result<(), String> {
        for (id, server) in self.servers.lock().drain() {
            info!("Stopping server for project {id}");
            server.handle.shutdown();
        }
        Ok(())
    }

    pub fn reload_endpoints(&self, project_id: &str) -> Result<(), String> {
        if let Some(server) = self.servers.lock().get(project_id) {
            server
                .state
                .reload_endpoints()
                .map_err(|e| format!("Failed to reload endpoints: {e}"))?;
            info!("Endpoints reloaded for project {project_id}");
        }
        Ok(())
    }

    pub fn reload_flows(&self, project_id: &str) -> Result<(), String> {
        if let Some(server) = self.servers.lock().get(project_id) {
            server
                .state
                .reload_flows()
                .map_err(|e| format!("Failed to reload flows: {e}"))?;
            info!("Flows reloaded for project {project_id}");
        }
        Ok(())
    }

    /// Manually trigger a flow on a running server.
    /// Returns the flow run ID for tracking.
    pub fn trigger_flow(&self, project_id: &str, flow_id: &str) -> Result<String, String> {
        let servers = self.servers.lock();
        let server = servers
            .get(project_id)
            .ok_or_else(|| "Server not running for this project. Start the server first.".to_string())?;

        server
            .state
            .trigger_flow_manual(flow_id)
            .map_err(|e| format!("Failed to trigger flow: {e}"))
    }

    pub fn reload_env_vars(&self, project_id: &str) -> Result<(), String> {
        if let Some(server) = self.servers.lock().get(project_id) {
            server
                .state
                .reload_env_vars()
                .map_err(|e| format!("Failed to reload env vars: {e}"))?;
            info!("Environment variables reloaded for project {project_id}");
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_new_creates_empty_manager() {
        let manager = ServerManager::new();
        assert!(manager.get_running_servers().is_empty());
    }

    #[test]
    fn test_is_running_false_for_unknown_project() {
        let manager = ServerManager::new();
        assert!(!manager.is_running("nonexistent-project"));
    }

    #[test]
    fn test_get_running_port_none_for_unknown_project() {
        let manager = ServerManager::new();
        assert!(manager.get_running_port("nonexistent-project").is_none());
    }

    #[test]
    fn test_get_running_servers_empty_for_new_manager() {
        let manager = ServerManager::new();
        let servers = manager.get_running_servers();
        assert!(servers.is_empty());
    }

    #[test]
    fn test_validate_port_range_valid_ports() {
        // Boundary: minimum valid port
        assert!(ServerManager::validate_port_range(1024).is_ok());
        // Typical ports
        assert!(ServerManager::validate_port_range(3000).is_ok());
        assert!(ServerManager::validate_port_range(8080).is_ok());
        // Boundary: maximum valid port
        assert!(ServerManager::validate_port_range(65535).is_ok());
    }

    #[test]
    fn test_validate_port_range_invalid_privileged_ports() {
        assert!(ServerManager::validate_port_range(0).is_err());
        assert!(ServerManager::validate_port_range(80).is_err());
        assert!(ServerManager::validate_port_range(443).is_err());
        assert!(ServerManager::validate_port_range(1023).is_err());
    }

    #[test]
    fn test_validate_port_range_error_message_content() {
        let err = ServerManager::validate_port_range(80).unwrap_err();
        assert!(
            err.contains("privileged"),
            "Error should mention privileged range, got: {err}"
        );
    }

    #[test]
    fn test_find_available_port_finds_a_port() {
        // Use a high port range that is very likely to have free ports
        let port = ServerManager::find_available_port(49152);
        assert!(
            port.is_some(),
            "Should find an available port in 49152-49252 range"
        );
        let p = port.unwrap();
        assert!(p >= 49152);
        assert!(p <= 49252);
    }

    #[test]
    fn test_find_available_port_clamps_below_minimum() {
        // Requesting port 80 (privileged) should still search starting from PORT_MIN (1024)
        let port = ServerManager::find_available_port(80);
        assert!(
            port.is_some(),
            "Should find an available port starting from PORT_MIN"
        );
        let p = port.unwrap();
        assert!(p >= PORT_MIN);
    }

    #[test]
    fn test_is_port_available_after_release() {
        // Bind to port 0 to get a random free port, then release it
        let listener = TcpListener::bind(("127.0.0.1", 0)).expect("Should bind to random port");
        let port = listener.local_addr().unwrap().port();
        // While bound, the port should NOT be available
        assert!(
            !ServerManager::is_port_available(port),
            "Port should be in use while listener is active"
        );
        // Drop the listener to release the port
        drop(listener);
        // After release, the port should be available
        assert!(
            ServerManager::is_port_available(port),
            "Port should be available after listener is dropped"
        );
    }

    #[test]
    fn test_stop_server_error_when_not_running() {
        let manager = ServerManager::new();
        let result = manager.stop_server("nonexistent-project");
        assert!(result.is_err());
        assert_eq!(result.unwrap_err(), "Server not running for this project");
    }

    #[test]
    fn test_reload_endpoints_ok_when_not_running() {
        let manager = ServerManager::new();
        let result = manager.reload_endpoints("nonexistent-project");
        assert!(
            result.is_ok(),
            "reload_endpoints should be a no-op when server is not running"
        );
    }

    #[test]
    fn test_stop_all_succeeds_when_empty() {
        let manager = ServerManager::new();
        let result = manager.stop_all();
        assert!(result.is_ok());
    }

    #[test]
    fn test_default_trait_creates_empty_manager() {
        let manager = ServerManager::default();
        assert!(manager.get_running_servers().is_empty());
        assert!(!manager.is_running("anything"));
    }
}
