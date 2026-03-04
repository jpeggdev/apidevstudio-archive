use super::DbError;
use regex::Regex;
use rusqlite::Connection;

// Schema for project.db (shareable data - safe to commit to version control)
// NOTE: Requests are stored in local.db (see local.rs) which contains sensitive data
// and should be gitignored.
const INIT_SQL: &str = r#"
CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    port INTEGER NOT NULL,
    is_running INTEGER DEFAULT 0,
    settings TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS endpoints (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('mock', 'webhook', 'proxy')),
    name TEXT NOT NULL,
    path TEXT NOT NULL,
    method TEXT NOT NULL,
    enabled INTEGER DEFAULT 1,
    config TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_endpoints_project_id ON endpoints(project_id);

-- Composite index for endpoint path lookups (performance optimization 2026-01-29)
CREATE INDEX IF NOT EXISTS idx_endpoints_project_method_path ON endpoints(project_id, method, path);

CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    theme TEXT DEFAULT 'dark',
    default_port INTEGER DEFAULT 3001,
    close_to_tray INTEGER DEFAULT 0,
    minimize_on_start INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO app_settings (id) VALUES (1);

CREATE TABLE IF NOT EXISTS operations (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    type TEXT NOT NULL,
    description TEXT NOT NULL,
    changes TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    undone_at TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_operations_project_id ON operations(project_id);
CREATE INDEX IF NOT EXISTS idx_operations_created_at ON operations(created_at);
"#;

pub fn init_schema(conn: &Connection) -> Result<(), DbError> {
    conn.execute_batch(INIT_SQL)?;
    migrate_schema(conn)?;
    Ok(())
}

fn migrate_schema(conn: &Connection) -> Result<(), DbError> {
    // NOTE: Requests table migrations are no longer needed here.
    // Requests are now stored in local.db (see local.rs) for security reasons.
    // The requests table in local.db includes is_recording by default.

    // Migration: Add operation_id column to endpoints if it doesn't exist
    let operation_id_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('endpoints') WHERE name='operation_id'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = operation_id_exists {
        if count == 0 {
            conn.execute("ALTER TABLE endpoints ADD COLUMN operation_id TEXT", [])?;
        }
    }

    // Migration: Add folder_path column to endpoints if it doesn't exist
    let folder_path_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('endpoints') WHERE name='folder_path'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = folder_path_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE endpoints ADD COLUMN folder_path TEXT DEFAULT ''",
                [],
            )?;
        }
    }

    // Migration: Add path column to projects if it doesn't exist
    let path_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('projects') WHERE name='path'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = path_exists {
        if count == 0 {
            conn.execute("ALTER TABLE projects ADD COLUMN path TEXT DEFAULT ''", [])?;
        }
    }

    // Migration: Add scrollbar_always_visible column
    let scrollbar_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('app_settings') WHERE name='scrollbar_always_visible'",
        [],
        |row| row.get(0)
    );

    if let Ok(count) = scrollbar_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN scrollbar_always_visible INTEGER DEFAULT 0",
                [],
            )?;
        }
    }

    // Migration: Add confirm_before_delete column
    let confirm_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('app_settings') WHERE name='confirm_before_delete'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = confirm_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN confirm_before_delete INTEGER DEFAULT 1",
                [],
            )?;
        }
    }

    // Migration: Add MCP server settings columns
    let mcp_port_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('app_settings') WHERE name='mcp_port'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = mcp_port_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN mcp_port INTEGER DEFAULT 3100",
                [],
            )?;
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN mcp_auto_start INTEGER DEFAULT 0",
                [],
            )?;
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN mcp_logging_mode TEXT DEFAULT 'rolling'",
                [],
            )?;
        }
    }

    // Migration: Convert endpoint paths from :id (Express.js) to {id} (OpenAPI) format
    // This is idempotent - paths already in {id} format won't be affected
    migrate_path_params_to_openapi(conn)?;

    // Migration: Add license columns to app_settings
    let license_key_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('app_settings') WHERE name='license_key'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = license_key_exists {
        if count == 0 {
            conn.execute("ALTER TABLE app_settings ADD COLUMN license_key TEXT", [])?;
            conn.execute("ALTER TABLE app_settings ADD COLUMN license_email TEXT", [])?;
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN license_status TEXT DEFAULT 'free'",
                [],
            )?;
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN license_activated_at TEXT",
                [],
            )?;
            conn.execute("ALTER TABLE app_settings ADD COLUMN machine_id TEXT", [])?;
        }
    }

    // Migration: Add animations_enabled column
    let animations_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('app_settings') WHERE name='animations_enabled'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = animations_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN animations_enabled INTEGER DEFAULT 1",
                [],
            )?;
        }
    }

    // Migration: Add update settings columns
    let check_updates_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('app_settings') WHERE name='check_updates_on_launch'",
        [],
        |row| row.get(0)
    );

    if let Ok(count) = check_updates_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN check_updates_on_launch INTEGER DEFAULT 1",
                [],
            )?;
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN auto_download_updates INTEGER DEFAULT 1",
                [],
            )?;
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN auto_install_updates INTEGER DEFAULT 0",
                [],
            )?;
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN start_on_boot INTEGER DEFAULT 0",
                [],
            )?;
        }
    }

    // Migration: Add developer_mode column
    let developer_mode_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('app_settings') WHERE name='developer_mode'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = developer_mode_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN developer_mode INTEGER DEFAULT 0",
                [],
            )?;
        }
    }

    // Migration: Add error_reporting_enabled column
    let error_reporting_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('app_settings') WHERE name='error_reporting_enabled'",
        [],
        |row| row.get(0)
    );

    if let Ok(count) = error_reporting_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN error_reporting_enabled INTEGER DEFAULT 1",
                [],
            )?;
        }
    }

    // Migration: Add archived column to projects
    let archived_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('projects') WHERE name='archived'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = archived_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE projects ADD COLUMN archived INTEGER DEFAULT 0",
                [],
            )?;
        }
    }

    // Migration: Create breadcrumbs table
    conn.execute_batch(
        r#"
CREATE TABLE IF NOT EXISTS breadcrumbs (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    category TEXT NOT NULL,
    data TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_breadcrumbs_timestamp ON breadcrumbs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_breadcrumbs_type ON breadcrumbs(type);
"#,
    )?;

    // Migration: Create error_reports table
    conn.execute_batch(
        r#"
CREATE TABLE IF NOT EXISTS error_reports (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    error_message TEXT,
    submitted INTEGER DEFAULT 0,
    submitted_at TEXT,
    file_path TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_error_reports_created_at ON error_reports(created_at DESC);
"#,
    )?;

    // Migration: Create environments table (original schema for fresh installs)
    conn.execute_batch(
        r#"
CREATE TABLE IF NOT EXISTS environments (
    id TEXT PRIMARY KEY,
    project_id TEXT,
    name TEXT NOT NULL,
    variables TEXT NOT NULL DEFAULT '[]',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_environments_project_id ON environments(project_id);
"#,
    )?;

    // Migration: Add default_environment_id to projects and remove is_active from environments
    migrate_environments_to_project_default(conn)?;

    // Migration: Create flows table
    conn.execute_batch(
        r#"
CREATE TABLE IF NOT EXISTS flows (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    nodes TEXT NOT NULL DEFAULT '[]',
    edges TEXT NOT NULL DEFAULT '[]',
    enabled INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_flows_project_id ON flows(project_id);
"#,
    )?;

    // Migration: Create flow_runs table for execution history
    conn.execute_batch(
        r#"
CREATE TABLE IF NOT EXISTS flow_runs (
    id TEXT PRIMARY KEY,
    flow_id TEXT NOT NULL,
    flow_name TEXT NOT NULL DEFAULT '',
    triggered_by TEXT DEFAULT 'endpoint',
    status TEXT DEFAULT 'running',
    steps_status TEXT DEFAULT '[]',
    started_at TEXT NOT NULL,
    completed_at TEXT,
    FOREIGN KEY (flow_id) REFERENCES flows(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_flow_runs_flow_id ON flow_runs(flow_id);
CREATE INDEX IF NOT EXISTS idx_flow_runs_started_at ON flow_runs(started_at DESC);
"#,
    )?;

    // Migration: Evolve flows from linear steps to graph nodes/edges
    let nodes_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('flows') WHERE name='nodes'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = nodes_exists {
        if count == 0 {
            conn.execute("ALTER TABLE flows ADD COLUMN nodes TEXT NOT NULL DEFAULT '[]'", [])?;
            conn.execute("ALTER TABLE flows ADD COLUMN edges TEXT NOT NULL DEFAULT '[]'", [])?;
        }
    }

    // Migration: Add color scheme settings columns
    let dark_scheme_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('app_settings') WHERE name='dark_color_scheme'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = dark_scheme_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN dark_color_scheme TEXT DEFAULT 'nord'",
                [],
            )?;
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN light_color_scheme TEXT DEFAULT 'warm-sand'",
                [],
            )?;
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN adaptive_time_enabled INTEGER DEFAULT 0",
                [],
            )?;
            conn.execute(
                "ALTER TABLE app_settings ADD COLUMN adaptive_battery_enabled INTEGER DEFAULT 0",
                [],
            )?;
        }
    }

    Ok(())
}

/// Migrate environments: move is_active flag to projects.default_environment_id,
/// make project_id nullable, and drop is_active column.
/// This is idempotent - checks column existence before running.
fn migrate_environments_to_project_default(conn: &Connection) -> Result<(), DbError> {
    // Step 1: Add default_environment_id column to projects if it doesn't exist
    let default_env_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('projects') WHERE name='default_environment_id'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = default_env_exists {
        if count == 0 {
            conn.execute(
                "ALTER TABLE projects ADD COLUMN default_environment_id TEXT",
                [],
            )?;

            // Migrate is_active data to default_environment_id (only if is_active column exists)
            let is_active_exists: Result<i32, _> = conn.query_row(
                "SELECT COUNT(*) FROM pragma_table_info('environments') WHERE name='is_active'",
                [],
                |row| row.get(0),
            );

            if let Ok(active_count) = is_active_exists {
                if active_count > 0 {
                    conn.execute(
                        "UPDATE projects SET default_environment_id = (
                            SELECT id FROM environments
                            WHERE environments.project_id = projects.id AND environments.is_active = 1
                            LIMIT 1
                        )",
                        [],
                    )?;
                }
            }
        }
    }

    // Step 2: Recreate environments table without is_active and with nullable project_id
    // Check if is_active column still exists (indicating migration hasn't run)
    let is_active_exists: Result<i32, _> = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('environments') WHERE name='is_active'",
        [],
        |row| row.get(0),
    );

    if let Ok(count) = is_active_exists {
        if count > 0 {
            conn.execute_batch(
                r#"
                CREATE TABLE environments_new (
                    id TEXT PRIMARY KEY,
                    project_id TEXT,
                    name TEXT NOT NULL,
                    variables TEXT NOT NULL DEFAULT '[]',
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
                );
                INSERT INTO environments_new (id, project_id, name, variables, created_at, updated_at)
                    SELECT id, project_id, name, variables, created_at, updated_at FROM environments;
                DROP TABLE environments;
                ALTER TABLE environments_new RENAME TO environments;
                CREATE INDEX idx_environments_project_id ON environments(project_id);
                "#,
            )?;
        }
    }

    // Step 3: Check project_id is nullable (NOT NULL constraint absent)
    // If the environments table was created with NOT NULL before this migration,
    // we need to handle that. The table recreation above already handles this.

    Ok(())
}

/// Migrate endpoint paths from Express.js `:id` format to OpenAPI `{id}` format.
/// This is idempotent and safe to run multiple times.
fn migrate_path_params_to_openapi(conn: &Connection) -> Result<(), DbError> {
    // Find all endpoints with :param style paths
    let mut stmt = conn.prepare("SELECT id, path FROM endpoints WHERE path LIKE '%:%'")?;

    let endpoints: Vec<(String, String)> = stmt
        .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
        .filter_map(|r| r.ok())
        .collect();

    if endpoints.is_empty() {
        return Ok(());
    }

    let param_re = Regex::new(r":(\w+)").unwrap();

    for (id, path) in endpoints {
        // Convert :userId to {userId}
        let new_path = param_re.replace_all(&path, "{$1}").to_string();

        if new_path != path {
            conn.execute(
                "UPDATE endpoints SET path = ?1 WHERE id = ?2",
                rusqlite::params![new_path, id],
            )?;
        }
    }

    Ok(())
}
