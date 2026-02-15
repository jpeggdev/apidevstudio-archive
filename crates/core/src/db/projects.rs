use super::{Database, DbError};
use crate::models::{Project, ProjectSettings, UpdateProjectData};
use chrono::Utc;
use rusqlite::params;
use uuid::Uuid;

impl Database {
    pub fn create_project(
        &self,
        name: String,
        port: u16,
        path: String,
    ) -> Result<Project, DbError> {
        let conn = self.conn.lock().unwrap();

        let project = Project {
            id: Uuid::new_v4().to_string(),
            name,
            description: None,
            port,
            is_running: false,
            archived: false,
            settings: ProjectSettings::default(),
            path,
            default_environment_id: None,
            created_at: Utc::now().to_rfc3339(),
            updated_at: Utc::now().to_rfc3339(),
        };

        let settings_json = serde_json::to_string(&project.settings)?;

        conn.execute(
            "INSERT INTO projects (id, name, description, port, is_running, archived, settings, path, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                &project.id,
                &project.name,
                &project.description,
                &project.port,
                &project.is_running,
                &project.archived,
                &settings_json,
                &project.path,
                &project.created_at,
                &project.updated_at,
            ],
        )?;

        Ok(project)
    }

    /// Restore a project with its original ID and timestamps (for undo/redo)
    pub fn restore_project(&self, project: Project) -> Result<Project, DbError> {
        let conn = self.conn.lock().unwrap();

        let settings_json = serde_json::to_string(&project.settings)?;

        conn.execute(
            "INSERT INTO projects (id, name, description, port, is_running, archived, settings, path, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                &project.id,
                &project.name,
                &project.description,
                &project.port,
                false, // Always restore as not running
                &project.archived,
                &settings_json,
                &project.path,
                &project.created_at,
                &project.updated_at,
            ],
        )?;

        Ok(project)
    }

    pub fn get_project(&self, id: impl AsRef<str>) -> Result<Project, DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, name, description, port, is_running, COALESCE(archived, 0), settings, path, default_environment_id, created_at, updated_at
             FROM projects WHERE id = ?1"
        )?;

        let project = stmt
            .query_row(params![id], |row| {
                let settings_json: String = row.get(6)?;
                let settings: ProjectSettings =
                    serde_json::from_str(&settings_json).map_err(|e| {
                        rusqlite::Error::FromSqlConversionFailure(
                            6,
                            rusqlite::types::Type::Text,
                            Box::new(e),
                        )
                    })?;

                Ok(Project {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    description: row.get(2)?,
                    port: row.get(3)?,
                    is_running: row.get(4)?,
                    archived: row.get(5)?,
                    settings,
                    path: row.get::<_, Option<String>>(7)?.unwrap_or_default(),
                    default_environment_id: row.get(8)?,
                    created_at: row.get(9)?,
                    updated_at: row.get(10)?,
                })
            })
            .map_err(|e| match e {
                rusqlite::Error::QueryReturnedNoRows => DbError::ProjectNotFound(id.to_string()),
                e => DbError::Sqlite(e),
            })?;

        Ok(project)
    }

    pub fn get_all_projects(&self) -> Result<Vec<Project>, DbError> {
        let conn = self.conn.lock().unwrap();

        let mut stmt = conn.prepare(
            "SELECT id, name, description, port, is_running, COALESCE(archived, 0), settings, path, default_environment_id, created_at, updated_at
             FROM projects ORDER BY created_at ASC"
        )?;

        let projects = stmt
            .query_map([], |row| {
                let settings_json: String = row.get(6)?;
                let settings: ProjectSettings =
                    serde_json::from_str(&settings_json).map_err(|e| {
                        rusqlite::Error::FromSqlConversionFailure(
                            6,
                            rusqlite::types::Type::Text,
                            Box::new(e),
                        )
                    })?;

                Ok(Project {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    description: row.get(2)?,
                    port: row.get(3)?,
                    is_running: row.get(4)?,
                    archived: row.get(5)?,
                    settings,
                    path: row.get::<_, Option<String>>(7)?.unwrap_or_default(),
                    default_environment_id: row.get(8)?,
                    created_at: row.get(9)?,
                    updated_at: row.get(10)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(projects)
    }

    pub fn update_project(
        &self,
        id: impl AsRef<str>,
        data: UpdateProjectData,
    ) -> Result<Project, DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        // First check if project exists (using the already-held connection)
        let exists: bool = conn
            .query_row("SELECT 1 FROM projects WHERE id = ?1", params![id], |_| {
                Ok(true)
            })
            .unwrap_or(false);

        if !exists {
            return Err(DbError::ProjectNotFound(id.to_string()));
        }

        let updated_at = Utc::now().to_rfc3339();

        if let Some(name) = &data.name {
            conn.execute(
                "UPDATE projects SET name = ?1, updated_at = ?2 WHERE id = ?3",
                params![name, &updated_at, id],
            )?;
        }
        if let Some(description) = &data.description {
            conn.execute(
                "UPDATE projects SET description = ?1, updated_at = ?2 WHERE id = ?3",
                params![description, &updated_at, id],
            )?;
        }
        if let Some(port) = data.port {
            conn.execute(
                "UPDATE projects SET port = ?1, updated_at = ?2 WHERE id = ?3",
                params![port, &updated_at, id],
            )?;
        }
        if let Some(settings) = &data.settings {
            let settings_json = serde_json::to_string(settings)?;
            conn.execute(
                "UPDATE projects SET settings = ?1, updated_at = ?2 WHERE id = ?3",
                params![settings_json, &updated_at, id],
            )?;
        }
        if let Some(path) = &data.path {
            conn.execute(
                "UPDATE projects SET path = ?1, updated_at = ?2 WHERE id = ?3",
                params![path, &updated_at, id],
            )?;
        }
        if let Some(default_env) = &data.default_environment_id {
            conn.execute(
                "UPDATE projects SET default_environment_id = ?1, updated_at = ?2 WHERE id = ?3",
                params![default_env, &updated_at, id],
            )?;
        }

        // Release the lock before calling get_project
        drop(conn);
        self.get_project(id)
    }

    pub fn delete_project(&self, id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        let rows_affected = conn.execute("DELETE FROM projects WHERE id = ?1", params![id])?;

        if rows_affected == 0 {
            return Err(DbError::ProjectNotFound(id.to_string()));
        }

        Ok(())
    }

    pub fn update_project_running_status(
        &self,
        id: impl AsRef<str>,
        is_running: bool,
    ) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();
        let updated_at = Utc::now().to_rfc3339();

        let rows_affected = conn.execute(
            "UPDATE projects SET is_running = ?1, updated_at = ?2 WHERE id = ?3",
            params![is_running, &updated_at, id],
        )?;

        if rows_affected == 0 {
            return Err(DbError::ProjectNotFound(id.to_string()));
        }

        Ok(())
    }

    pub fn reset_all_running_status(&self) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let updated_at = Utc::now().to_rfc3339();

        conn.execute(
            "UPDATE projects SET is_running = 0, updated_at = ?1",
            params![&updated_at],
        )?;

        Ok(())
    }

    pub fn update_project_port(&self, id: impl AsRef<str>, port: u16) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();
        let updated_at = Utc::now().to_rfc3339();

        let rows_affected = conn.execute(
            "UPDATE projects SET port = ?1, updated_at = ?2 WHERE id = ?3",
            params![port, &updated_at, id],
        )?;

        if rows_affected == 0 {
            return Err(DbError::ProjectNotFound(id.to_string()));
        }

        Ok(())
    }

    pub fn archive_project(&self, id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();
        let updated_at = Utc::now().to_rfc3339();

        let rows_affected = conn.execute(
            "UPDATE projects SET archived = 1, updated_at = ?1 WHERE id = ?2",
            params![&updated_at, id],
        )?;

        if rows_affected == 0 {
            return Err(DbError::ProjectNotFound(id.to_string()));
        }

        Ok(())
    }

    pub fn unarchive_project(&self, id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();
        let updated_at = Utc::now().to_rfc3339();

        let rows_affected = conn.execute(
            "UPDATE projects SET archived = 0, updated_at = ?1 WHERE id = ?2",
            params![&updated_at, id],
        )?;

        if rows_affected == 0 {
            return Err(DbError::ProjectNotFound(id.to_string()));
        }

        Ok(())
    }
}
