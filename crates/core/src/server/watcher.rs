//! File Watcher for Hot Reload
//!
//! Watches for changes to endpoints.json and triggers endpoint reload.

use super::state::AppState;
use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use std::path::Path;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::mpsc;
use tracing::{error, info, warn};

/// File watcher for hot-reloading endpoints
pub struct EndpointWatcher {
    _watcher: RecommendedWatcher,
    stop_tx: mpsc::Sender<()>,
}

impl EndpointWatcher {
    /// Create a new watcher for the given path
    /// Watches for changes to endpoints.json and reloads the server state
    pub fn new(path: &Path, state: Arc<AppState>) -> Result<Self, WatchError> {
        let (tx, mut rx) = mpsc::channel::<notify::Result<Event>>(100);
        let (stop_tx, mut stop_rx) = mpsc::channel::<()>(1);

        // Create watcher
        let watcher = RecommendedWatcher::new(
            move |res: notify::Result<Event>| {
                let _ = tx.blocking_send(res);
            },
            Config::default().with_poll_interval(Duration::from_secs(1)),
        )
        .map_err(|e| WatchError::InitError(e.to_string()))?;

        // Watch the directory
        let mut watcher = watcher;
        watcher
            .watch(path, RecursiveMode::NonRecursive)
            .map_err(|e| WatchError::WatchError(e.to_string()))?;

        info!("Watching for changes in: {}", path.display());

        // Spawn task to handle events
        let state_clone = state;
        tokio::spawn(async move {
            loop {
                tokio::select! {
                    Some(res) = rx.recv() => {
                        match res {
                            Ok(event) => {
                                if should_reload(&event) {
                                    info!("File change detected, reloading endpoints...");
                                    if let Err(e) = state_clone.reload_endpoints() {
                                        error!("Failed to reload endpoints: {}", e);
                                    } else {
                                        info!("Endpoints reloaded successfully");
                                    }
                                }
                            }
                            Err(e) => {
                                warn!("Watch error: {}", e);
                            }
                        }
                    }
                    _ = stop_rx.recv() => {
                        info!("File watcher stopped");
                        break;
                    }
                }
            }
        });

        Ok(Self {
            _watcher: watcher,
            stop_tx,
        })
    }

    /// Stop watching for changes
    pub async fn stop(self) {
        let _ = self.stop_tx.send(()).await;
    }
}

/// Check if the event should trigger a reload
fn should_reload(event: &Event) -> bool {
    // Only reload on create, modify, or remove events
    match event.kind {
        EventKind::Create(_) | EventKind::Modify(_) | EventKind::Remove(_) => {
            // Check if any path ends with endpoints.json
            event.paths.iter().any(|p| {
                p.file_name()
                    .map(|name| name == "endpoints.json")
                    .unwrap_or(false)
            })
        }
        _ => false,
    }
}

/// Watch errors
#[derive(Debug, thiserror::Error)]
pub enum WatchError {
    #[error("Failed to initialize watcher: {0}")]
    InitError(String),

    #[error("Failed to watch path: {0}")]
    WatchError(String),
}

#[cfg(test)]
mod tests {
    use super::*;
    use notify::event::{CreateKind, ModifyKind};
    use std::path::PathBuf;

    #[test]
    fn test_should_reload_create() {
        let event = Event {
            kind: EventKind::Create(CreateKind::File),
            paths: vec![PathBuf::from("/some/path/endpoints.json")],
            attrs: Default::default(),
        };
        assert!(should_reload(&event));
    }

    #[test]
    fn test_should_reload_modify() {
        let event = Event {
            kind: EventKind::Modify(ModifyKind::Data(notify::event::DataChange::Content)),
            paths: vec![PathBuf::from("/some/path/endpoints.json")],
            attrs: Default::default(),
        };
        assert!(should_reload(&event));
    }

    #[test]
    fn test_should_not_reload_other_files() {
        let event = Event {
            kind: EventKind::Modify(ModifyKind::Data(notify::event::DataChange::Content)),
            paths: vec![PathBuf::from("/some/path/project.json")],
            attrs: Default::default(),
        };
        assert!(!should_reload(&event));
    }
}
