//! HTTP Mock Server
//!
//! Axum-based HTTP server that serves mock endpoints, webhooks, and proxies.
//! Supports loading configuration from database or JSON files.

mod handlers;
mod router;
mod state;
mod watcher;

use crate::models::{Endpoint, Project, ProjectSettings};
use crate::tls::{load_or_generate_cert, load_rustls_config, CertificateInfo};
use crate::Database;
use axum::Router;
use std::fs;
use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::sync::oneshot;
use tower_http::cors::{Any, CorsLayer};
use tower_http::limit::RequestBodyLimitLayer;
use tracing::{error, info};

pub use handlers::*;
pub use router::*;
pub use state::*;
pub use watcher::*;

/// HTTPS configuration
#[derive(Debug, Clone, Default)]
pub struct HttpsConfig {
    /// Whether HTTPS is enabled
    pub enabled: bool,
    /// Path to certificate file (optional - auto-generated if not set)
    pub cert_path: Option<PathBuf>,
    /// Path to private key file (optional - auto-generated if not set)
    pub key_path: Option<PathBuf>,
}

/// Server configuration
#[derive(Debug, Clone)]
pub struct ServerConfig {
    pub port: u16,
    pub host: String,
    pub cors_enabled: bool,
    pub https: HttpsConfig,
}

impl Default for ServerConfig {
    fn default() -> Self {
        Self {
            port: 3001,
            host: "127.0.0.1".to_string(),
            cors_enabled: true,
            https: HttpsConfig::default(),
        }
    }
}

impl ServerConfig {
    /// Create config from project settings
    pub fn from_project(project: &Project) -> Self {
        Self {
            port: project.port,
            host: "127.0.0.1".to_string(),
            cors_enabled: project.settings.cors.enabled,
            https: HttpsConfig {
                enabled: project.settings.https.enabled,
                cert_path: project.settings.https.cert_path.clone().map(PathBuf::from),
                key_path: project.settings.https.key_path.clone().map(PathBuf::from),
            },
        }
    }
}

/// Handle for controlling a running server
pub struct ServerHandle {
    pub port: u16,
    pub addr: SocketAddr,
    /// Whether the server is using HTTPS
    pub https: bool,
    /// Full URL for the server
    pub url: String,
    /// Certificate info if HTTPS is enabled
    pub certificate: Option<CertificateInfo>,
    shutdown_tx: oneshot::Sender<()>,
}

impl ServerHandle {
    /// Signal the server to shut down
    pub fn shutdown(self) {
        let _ = self.shutdown_tx.send(());
    }
}

/// HTTP mock server
pub struct Server {
    config: ServerConfig,
    state: Arc<AppState>,
}

impl Server {
    /// Create a new server with configuration
    pub fn new(config: ServerConfig) -> Self {
        let state = Arc::new(AppState::new());
        Self { config, state }
    }

    /// Create server from database, loading project and endpoints
    ///
    /// The LocalDatabase is used for request logging (stores sensitive data like auth headers).
    pub fn from_database(
        db: Arc<Database>,
        local_db: Arc<crate::LocalDatabase>,
        project_id: &str,
    ) -> Result<Self, ServerError> {
        let project = db.get_project(project_id).map_err(|e| match e {
            crate::db::DbError::ProjectNotFound(id) => ServerError::ProjectNotFound(id),
            e => ServerError::DatabaseError(e.to_string()),
        })?;

        let endpoints = db
            .get_endpoints(project_id)
            .map_err(|e| ServerError::DatabaseError(e.to_string()))?;

        let config = ServerConfig::from_project(&project);
        let state = Arc::new(AppState::from_database(
            Arc::clone(&db),
            local_db,
            project_id,
            endpoints,
            project.settings,
        )?);

        // Load active environment variables
        if let Ok(Some(env)) = db.get_active_environment(project_id) {
            let vars = env
                .variables
                .iter()
                .filter(|v| v.enabled)
                .map(|v| (v.key.clone(), v.value.clone()))
                .collect();
            state.set_env_vars(vars);
        }

        // Load enabled flows into the runtime engine
        if let Err(e) = state.reload_flows() {
            error!("Failed to load flows: {}", e);
        }

        Ok(Self { config, state })
    }

    /// Create server from JSON files (project.json + endpoints.json)
    pub fn from_json_files(path: &Path) -> Result<Self, ServerError> {
        // Read project.json
        let project_path = path.join("project.json");
        let project_content = fs::read_to_string(&project_path)
            .map_err(|e| ServerError::FileError(format!("Failed to read project.json: {}", e)))?;

        let project_file: ProjectFile = serde_json::from_str(&project_content)
            .map_err(|e| ServerError::ParseError(format!("Invalid project.json: {}", e)))?;

        // Read endpoints.json
        let endpoints_path = path.join("endpoints.json");
        let endpoints: Vec<Endpoint> = if endpoints_path.exists() {
            let content = fs::read_to_string(&endpoints_path).map_err(|e| {
                ServerError::FileError(format!("Failed to read endpoints.json: {}", e))
            })?;

            let endpoints_file: EndpointsFile = serde_json::from_str(&content)
                .map_err(|e| ServerError::ParseError(format!("Invalid endpoints.json: {}", e)))?;

            endpoints_file.endpoints
        } else {
            Vec::new()
        };

        let config = ServerConfig {
            port: project_file.port,
            host: "127.0.0.1".to_string(),
            cors_enabled: project_file.settings.cors.enabled,
            https: HttpsConfig {
                enabled: project_file.settings.https.enabled,
                cert_path: project_file
                    .settings
                    .https
                    .cert_path
                    .clone()
                    .map(PathBuf::from),
                key_path: project_file
                    .settings
                    .https
                    .key_path
                    .clone()
                    .map(PathBuf::from),
            },
        };

        let state = Arc::new(AppState::from_json(
            path.to_path_buf(),
            endpoints,
            project_file.settings,
        )?);

        Ok(Self { config, state })
    }

    /// Get a reference to the app state
    pub fn state(&self) -> Arc<AppState> {
        Arc::clone(&self.state)
    }

    /// Set the port (useful when the default port is unavailable)
    pub fn set_port(&mut self, port: u16) {
        self.config.port = port;
    }

    /// Get the configured port
    pub fn port(&self) -> u16 {
        self.config.port
    }

    /// Reload endpoints from source (database or JSON)
    pub fn reload_endpoints(&self) -> Result<(), ServerError> {
        self.state.reload_endpoints()
    }

    /// Start the server, returns a handle for controlling it
    pub async fn start(self) -> Result<ServerHandle, ServerError> {
        let addr: SocketAddr = format!("{}:{}", self.config.host, self.config.port)
            .parse()
            .map_err(|e| ServerError::ConfigError(format!("Invalid address: {}", e)))?;

        // Build router
        let app = self.build_router();

        // Create shutdown channel
        let (shutdown_tx, shutdown_rx) = oneshot::channel();

        if self.config.https.enabled {
            // HTTPS mode
            self.start_https(addr, app, shutdown_tx, shutdown_rx).await
        } else {
            // HTTP mode
            self.start_http(addr, app, shutdown_tx, shutdown_rx).await
        }
    }

    /// Start the server in HTTP mode
    async fn start_http(
        &self,
        addr: SocketAddr,
        app: Router,
        shutdown_tx: oneshot::Sender<()>,
        shutdown_rx: oneshot::Receiver<()>,
    ) -> Result<ServerHandle, ServerError> {
        // Create TCP listener
        let listener = tokio::net::TcpListener::bind(addr)
            .await
            .map_err(|e| ServerError::BindError(format!("Failed to bind to {}: {}", addr, e)))?;

        let actual_addr = listener
            .local_addr()
            .map_err(|e| ServerError::BindError(format!("Failed to get local address: {}", e)))?;

        let url = format!("http://{}:{}", self.config.host, actual_addr.port());
        info!("Starting HTTP server on {}", url);

        // Spawn server task with ConnectInfo support for client IP extraction
        tokio::spawn(async move {
            axum::serve(
                listener,
                app.into_make_service_with_connect_info::<std::net::SocketAddr>(),
            )
            .with_graceful_shutdown(async {
                let _ = shutdown_rx.await;
                info!("Server shutting down");
            })
            .await
            .unwrap_or_else(|e| error!("Server error: {}", e));
        });

        Ok(ServerHandle {
            port: actual_addr.port(),
            addr: actual_addr,
            https: false,
            url,
            certificate: None,
            shutdown_tx,
        })
    }

    /// Start the server in HTTPS mode
    async fn start_https(
        &self,
        addr: SocketAddr,
        app: Router,
        shutdown_tx: oneshot::Sender<()>,
        shutdown_rx: oneshot::Receiver<()>,
    ) -> Result<ServerHandle, ServerError> {
        // Load or generate certificate
        let cert_info = if let (Some(cert_path), Some(key_path)) =
            (&self.config.https.cert_path, &self.config.https.key_path)
        {
            // Use provided paths
            CertificateInfo {
                cert_path: cert_path.clone(),
                key_path: key_path.clone(),
                fingerprint: String::new(), // Will be populated when loading
                expires_at: String::new(),
                days_until_expiry: 0,
            }
        } else {
            // Auto-generate certificate
            load_or_generate_cert().map_err(|e| {
                ServerError::ConfigError(format!("Failed to load/generate certificate: {}", e))
            })?
        };

        // Load rustls config
        let rustls_config = load_rustls_config(&cert_info.cert_path, &cert_info.key_path)
            .map_err(|e| ServerError::ConfigError(format!("Failed to load TLS config: {}", e)))?;

        // Create axum-server TLS config
        let tls_config = axum_server::tls_rustls::RustlsConfig::from_config(rustls_config);

        let url = format!("https://{}:{}", self.config.host, addr.port());
        info!("Starting HTTPS server on {}", url);

        let actual_port = addr.port();
        let host = self.config.host.clone();

        // Create handle for graceful shutdown
        let server_handle = axum_server::Handle::new();
        let server_handle_clone = server_handle.clone();

        // Spawn HTTPS server task
        tokio::spawn(async move {
            axum_server::bind_rustls(addr, tls_config)
                .handle(server_handle_clone)
                .serve(app.into_make_service_with_connect_info::<std::net::SocketAddr>())
                .await
                .unwrap_or_else(|e| error!("HTTPS server error: {}", e));
        });

        // Spawn shutdown listener
        tokio::spawn(async move {
            let _ = shutdown_rx.await;
            info!("HTTPS server shutting down");
            server_handle.graceful_shutdown(None);
        });

        Ok(ServerHandle {
            port: actual_port,
            addr,
            https: true,
            url: format!("https://{}:{}", host, actual_port),
            certificate: Some(cert_info),
            shutdown_tx,
        })
    }

    /// Build the Axum router with all routes
    fn build_router(&self) -> Router {
        let mut router: Router<Arc<AppState>> = Router::new();

        // Health check endpoint
        router = router.route("/__health", axum::routing::get(health_check));

        // Catch-all route for dynamic endpoint matching
        router = router.fallback(handle_request);

        // Add permissive CORS if enabled (allows all origins, methods, headers)
        // This is intentional for a local dev tool - see docs/security/security-decisions.md
        if self.config.cors_enabled {
            let cors = CorsLayer::new()
                .allow_origin(Any)
                .allow_methods(Any)
                .allow_headers(Any);
            router = router.layer(cors);
        }

        // Add request body size limit (performance & security optimization 2026-01-29)
        // Prevents memory exhaustion from large request bodies
        // 10MB limit is reasonable for API testing/mocking
        router = router.layer(RequestBodyLimitLayer::new(10 * 1024 * 1024));

        // Add state - this consumes the state type parameter
        router.with_state(Arc::clone(&self.state))
    }
}

/// Health check response
async fn health_check() -> &'static str {
    "OK"
}

/// Project file structure for JSON mode
#[derive(Debug, Clone, serde::Deserialize)]
pub struct ProjectFile {
    pub name: String,
    pub description: Option<String>,
    pub port: u16,
    #[serde(default)]
    pub settings: ProjectSettings,
}

/// Endpoints file structure for JSON mode
#[derive(Debug, Clone, serde::Deserialize)]
pub struct EndpointsFile {
    pub endpoints: Vec<Endpoint>,
}

/// Server errors
#[derive(Debug, thiserror::Error)]
pub enum ServerError {
    #[error("Configuration error: {0}")]
    ConfigError(String),

    #[error("Failed to bind: {0}")]
    BindError(String),

    #[error("Database error: {0}")]
    DatabaseError(String),

    #[error("Project not found: {0}")]
    ProjectNotFound(String),

    #[error("File error: {0}")]
    FileError(String),

    #[error("Parse error: {0}")]
    ParseError(String),

    #[error("Endpoint not found")]
    EndpointNotFound,

    #[error("Internal error: {0}")]
    InternalError(String),
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_server_config_default() {
        let config = ServerConfig::default();
        assert_eq!(config.port, 3001);
        assert_eq!(config.host, "127.0.0.1");
        assert!(config.cors_enabled);
    }
}
