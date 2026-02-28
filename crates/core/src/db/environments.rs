use super::{Database, DbError};
use crate::models::{Environment, NewEnvironment, UpdateEnvironmentData};
use chrono::Utc;
use rusqlite::params;
use uuid::Uuid;

impl Database {
    /// Create a new environment (project-scoped if project_id is Some, global if None)
    pub fn create_environment(&self, new_env: NewEnvironment) -> Result<Environment, DbError> {
        let conn = self.conn.lock().unwrap();
        let now = Utc::now().to_rfc3339();
        let id = Uuid::new_v4().to_string();
        let variables_json = serde_json::to_string(&new_env.variables)?;

        conn.execute(
            "INSERT INTO environments (id, project_id, name, variables, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                &id,
                &new_env.project_id,
                &new_env.name,
                &variables_json,
                &now,
                &now,
            ],
        )?;

        Ok(Environment {
            id,
            project_id: new_env.project_id,
            name: new_env.name,
            variables: new_env.variables,
            created_at: now.clone(),
            updated_at: now,
        })
    }

    /// Get a single environment by ID
    pub fn get_environment(&self, id: impl AsRef<str>) -> Result<Environment, DbError> {
        let conn = self.conn.lock().unwrap();
        let id_str = id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, name, variables, created_at, updated_at
             FROM environments WHERE id = ?1",
        )?;

        stmt.query_row(params![id_str], |row| {
            let variables_json: String = row.get(3)?;
            Ok(Environment {
                id: row.get(0)?,
                project_id: row.get(1)?,
                name: row.get(2)?,
                variables: serde_json::from_str(&variables_json).unwrap_or_default(),
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })
        .map_err(|e| match e {
            rusqlite::Error::QueryReturnedNoRows => {
                DbError::EnvironmentNotFound(id_str.to_string())
            }
            e => DbError::Sqlite(e),
        })
    }

    /// Get environments visible to a project: project-scoped first, then globals.
    /// If project_id is None, returns only global environments.
    pub fn get_environments(
        &self,
        project_id: Option<&str>,
    ) -> Result<Vec<Environment>, DbError> {
        let conn = self.conn.lock().unwrap();

        let map_row = |row: &rusqlite::Row<'_>| -> rusqlite::Result<Environment> {
            let variables_json: String = row.get(3)?;
            Ok(Environment {
                id: row.get(0)?,
                project_id: row.get(1)?,
                name: row.get(2)?,
                variables: serde_json::from_str(&variables_json).unwrap_or_default(),
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        };

        match project_id {
            Some(pid) => {
                // Return project-scoped envs first, then globals, each group sorted by name
                let mut stmt = conn.prepare(
                    "SELECT id, project_id, name, variables, created_at, updated_at
                     FROM environments
                     WHERE project_id = ?1 OR project_id IS NULL
                     ORDER BY CASE WHEN project_id IS NOT NULL THEN 0 ELSE 1 END, name ASC",
                )?;

                let envs: Vec<Environment> = stmt
                    .query_map(params![pid], map_row)?
                    .filter_map(|r| r.ok())
                    .collect();
                Ok(envs)
            }
            None => {
                // Return only global environments
                let mut stmt = conn.prepare(
                    "SELECT id, project_id, name, variables, created_at, updated_at
                     FROM environments
                     WHERE project_id IS NULL
                     ORDER BY name ASC",
                )?;

                let envs: Vec<Environment> = stmt
                    .query_map([], map_row)?
                    .filter_map(|r| r.ok())
                    .collect();
                Ok(envs)
            }
        }
    }

    /// Get the active environment for a project by looking up projects.default_environment_id
    pub fn get_active_environment(
        &self,
        project_id: &str,
    ) -> Result<Option<Environment>, DbError> {
        let conn = self.conn.lock().unwrap();

        // Look up the project's default_environment_id
        let env_id: Option<String> = conn
            .query_row(
                "SELECT default_environment_id FROM projects WHERE id = ?1",
                params![project_id],
                |row| row.get(0),
            )
            .map_err(|e| match e {
                rusqlite::Error::QueryReturnedNoRows => {
                    DbError::ProjectNotFound(project_id.to_string())
                }
                e => DbError::Sqlite(e),
            })?;

        let env_id = match env_id {
            Some(id) => id,
            None => return Ok(None),
        };

        // Fetch the environment
        let result = conn.query_row(
            "SELECT id, project_id, name, variables, created_at, updated_at
             FROM environments WHERE id = ?1",
            params![&env_id],
            |row| {
                let variables_json: String = row.get(3)?;
                Ok(Environment {
                    id: row.get(0)?,
                    project_id: row.get(1)?,
                    name: row.get(2)?,
                    variables: serde_json::from_str(&variables_json).unwrap_or_default(),
                    created_at: row.get(4)?,
                    updated_at: row.get(5)?,
                })
            },
        );

        match result {
            Ok(env) => Ok(Some(env)),
            // Stale reference - env was deleted but project still points to it
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(DbError::Sqlite(e)),
        }
    }

    /// Update an environment
    pub fn update_environment(
        &self,
        id: impl AsRef<str>,
        data: UpdateEnvironmentData,
    ) -> Result<Environment, DbError> {
        let id_str = id.as_ref();
        let conn = self.conn.lock().unwrap();
        let now = Utc::now().to_rfc3339();

        // Verify it exists
        let exists: bool = conn
            .query_row(
                "SELECT 1 FROM environments WHERE id = ?1",
                params![id_str],
                |_| Ok(true),
            )
            .unwrap_or(false);

        if !exists {
            return Err(DbError::EnvironmentNotFound(id_str.to_string()));
        }

        if let Some(name) = &data.name {
            conn.execute(
                "UPDATE environments SET name = ?1, updated_at = ?2 WHERE id = ?3",
                params![name, &now, id_str],
            )?;
        }

        if let Some(variables) = &data.variables {
            let variables_json = serde_json::to_string(variables)?;
            conn.execute(
                "UPDATE environments SET variables = ?1, updated_at = ?2 WHERE id = ?3",
                params![&variables_json, &now, id_str],
            )?;
        }

        if let Some(project_id) = &data.project_id {
            match project_id {
                Some(pid) => {
                    conn.execute(
                        "UPDATE environments SET project_id = ?1, updated_at = ?2 WHERE id = ?3",
                        params![pid, &now, id_str],
                    )?;
                }
                None => {
                    conn.execute(
                        "UPDATE environments SET project_id = NULL, updated_at = ?1 WHERE id = ?2",
                        params![&now, id_str],
                    )?;
                }
            }
        }

        drop(conn);
        self.get_environment(id_str)
    }

    /// Set the default environment for a project.
    /// Pass None for environment_id to clear the default.
    /// Validates that the environment exists and is accessible (same project or global).
    pub fn set_active_environment(
        &self,
        project_id: &str,
        environment_id: Option<&str>,
    ) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let now = Utc::now().to_rfc3339();

        match environment_id {
            Some(env_id) => {
                // Validate the env exists and is accessible (same project or global)
                let accessible: bool = conn
                    .query_row(
                        "SELECT 1 FROM environments WHERE id = ?1 AND (project_id = ?2 OR project_id IS NULL)",
                        params![env_id, project_id],
                        |_| Ok(true),
                    )
                    .unwrap_or(false);

                if !accessible {
                    return Err(DbError::EnvironmentNotFound(env_id.to_string()));
                }

                conn.execute(
                    "UPDATE projects SET default_environment_id = ?1, updated_at = ?2 WHERE id = ?3",
                    params![env_id, &now, project_id],
                )?;
            }
            None => {
                conn.execute(
                    "UPDATE projects SET default_environment_id = NULL, updated_at = ?1 WHERE id = ?2",
                    params![&now, project_id],
                )?;
            }
        }

        Ok(())
    }

    /// Delete an environment. Also clears any project's default_environment_id that references it.
    pub fn delete_environment(&self, id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let id_str = id.as_ref();

        // Clear any project defaults pointing to this environment
        conn.execute(
            "UPDATE projects SET default_environment_id = NULL WHERE default_environment_id = ?1",
            params![id_str],
        )?;

        let rows = conn.execute("DELETE FROM environments WHERE id = ?1", params![id_str])?;

        if rows == 0 {
            return Err(DbError::EnvironmentNotFound(id_str.to_string()));
        }

        Ok(())
    }

    /// Duplicate an environment with a new name
    pub fn duplicate_environment(
        &self,
        id: impl AsRef<str>,
        new_name: String,
    ) -> Result<Environment, DbError> {
        let source = self.get_environment(id)?;

        self.create_environment(NewEnvironment {
            project_id: source.project_id,
            name: new_name,
            variables: source.variables,
        })
    }
}

#[cfg(test)]
mod tests {
    use crate::db::initialize_in_memory;
    use crate::models::{NewEnvironment, UpdateEnvironmentData, Variable};
    use crate::Database;

    fn setup() -> Database {
        let conn = initialize_in_memory().expect("Failed to init in-memory db");
        let db = Database::new(conn);
        db.create_project("Test".to_string(), 3001, String::new())
            .expect("Failed to create project");
        db
    }

    fn test_vars() -> Vec<Variable> {
        vec![
            Variable {
                key: "BASE_URL".to_string(),
                value: "http://localhost:3000".to_string(),
                is_secret: false,
                enabled: true,
            },
            Variable {
                key: "API_KEY".to_string(),
                value: "sk-test-123".to_string(),
                is_secret: true,
                enabled: true,
            },
        ]
    }

    #[test]
    fn test_create_environment() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        let env = db
            .create_environment(NewEnvironment {
                project_id: Some(project_id.clone()),
                name: "Development".to_string(),
                variables: test_vars(),
            })
            .unwrap();

        assert_eq!(env.name, "Development");
        assert_eq!(env.project_id, Some(project_id.clone()));
        assert_eq!(env.variables.len(), 2);
    }

    #[test]
    fn test_create_global_environment() {
        let db = setup();

        let env = db
            .create_environment(NewEnvironment {
                project_id: None,
                name: "Shared Staging".to_string(),
                variables: test_vars(),
            })
            .unwrap();

        assert_eq!(env.name, "Shared Staging");
        assert!(env.project_id.is_none());
        assert_eq!(env.variables.len(), 2);
    }

    #[test]
    fn test_get_environment() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        let created = db
            .create_environment(NewEnvironment {
                project_id: Some(project_id.clone()),
                name: "Staging".to_string(),
                variables: test_vars(),
            })
            .unwrap();

        let fetched = db.get_environment(&created.id).unwrap();
        assert_eq!(fetched.id, created.id);
        assert_eq!(fetched.name, "Staging");
        assert_eq!(fetched.variables.len(), 2);
    }

    #[test]
    fn test_get_environment_not_found() {
        let db = setup();
        let result = db.get_environment("nonexistent-id");
        assert!(result.is_err());
    }

    #[test]
    fn test_get_environments_with_project() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        db.create_environment(NewEnvironment {
            project_id: Some(project_id.clone()),
            name: "Development".to_string(),
            variables: vec![],
        })
        .unwrap();

        db.create_environment(NewEnvironment {
            project_id: Some(project_id.clone()),
            name: "Production".to_string(),
            variables: vec![],
        })
        .unwrap();

        let envs = db.get_environments(Some(project_id)).unwrap();
        assert_eq!(envs.len(), 2);
    }

    #[test]
    fn test_get_environments_includes_globals() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        // Create project-scoped env
        db.create_environment(NewEnvironment {
            project_id: Some(project_id.clone()),
            name: "Dev".to_string(),
            variables: vec![],
        })
        .unwrap();

        // Create global env
        db.create_environment(NewEnvironment {
            project_id: None,
            name: "Global Staging".to_string(),
            variables: vec![],
        })
        .unwrap();

        // Should return both when querying for a project
        let envs = db.get_environments(Some(project_id)).unwrap();
        assert_eq!(envs.len(), 2);
        // Project-scoped should come first
        assert!(envs[0].project_id.is_some());
        assert!(envs[1].project_id.is_none());
    }

    #[test]
    fn test_get_environments_globals_only() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        db.create_environment(NewEnvironment {
            project_id: Some(project_id.clone()),
            name: "Dev".to_string(),
            variables: vec![],
        })
        .unwrap();

        db.create_environment(NewEnvironment {
            project_id: None,
            name: "Global".to_string(),
            variables: vec![],
        })
        .unwrap();

        // None should return only globals
        let envs = db.get_environments(None).unwrap();
        assert_eq!(envs.len(), 1);
        assert_eq!(envs[0].name, "Global");
    }

    #[test]
    fn test_set_active_environment() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        let env1 = db
            .create_environment(NewEnvironment {
                project_id: Some(project_id.clone()),
                name: "Dev".to_string(),
                variables: test_vars(),
            })
            .unwrap();

        let env2 = db
            .create_environment(NewEnvironment {
                project_id: Some(project_id.clone()),
                name: "Prod".to_string(),
                variables: vec![],
            })
            .unwrap();

        // Activate env1
        db.set_active_environment(project_id, Some(&env1.id))
            .unwrap();
        let active = db.get_active_environment(project_id).unwrap();
        assert!(active.is_some());
        assert_eq!(active.unwrap().id, env1.id);

        // Switch to env2
        db.set_active_environment(project_id, Some(&env2.id))
            .unwrap();
        let active = db.get_active_environment(project_id).unwrap();
        assert!(active.is_some());
        assert_eq!(active.unwrap().id, env2.id);

        // Deactivate all
        db.set_active_environment(project_id, None).unwrap();
        let active = db.get_active_environment(project_id).unwrap();
        assert!(active.is_none());
    }

    #[test]
    fn test_set_active_global_environment() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        // Create a global environment
        let global_env = db
            .create_environment(NewEnvironment {
                project_id: None,
                name: "Global Staging".to_string(),
                variables: test_vars(),
            })
            .unwrap();

        // Set global env as project default
        db.set_active_environment(project_id, Some(&global_env.id))
            .unwrap();
        let active = db.get_active_environment(project_id).unwrap();
        assert!(active.is_some());
        assert_eq!(active.unwrap().id, global_env.id);
    }

    #[test]
    fn test_update_environment() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        let env = db
            .create_environment(NewEnvironment {
                project_id: Some(project_id.clone()),
                name: "Old Name".to_string(),
                variables: vec![],
            })
            .unwrap();

        let updated = db
            .update_environment(
                &env.id,
                UpdateEnvironmentData {
                    name: Some("New Name".to_string()),
                    variables: Some(test_vars()),
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(updated.name, "New Name");
        assert_eq!(updated.variables.len(), 2);
    }

    #[test]
    fn test_delete_environment() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        let env = db
            .create_environment(NewEnvironment {
                project_id: Some(project_id.clone()),
                name: "To Delete".to_string(),
                variables: vec![],
            })
            .unwrap();

        db.delete_environment(&env.id).unwrap();
        assert!(db.get_environment(&env.id).is_err());
    }

    #[test]
    fn test_delete_environment_clears_project_default() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        let env = db
            .create_environment(NewEnvironment {
                project_id: Some(project_id.clone()),
                name: "Default Env".to_string(),
                variables: vec![],
            })
            .unwrap();

        // Set as default
        db.set_active_environment(project_id, Some(&env.id))
            .unwrap();
        assert!(db.get_active_environment(project_id).unwrap().is_some());

        // Delete env - should clear project default
        db.delete_environment(&env.id).unwrap();
        assert!(db.get_active_environment(project_id).unwrap().is_none());
    }

    #[test]
    fn test_delete_environment_not_found() {
        let db = setup();
        let result = db.delete_environment("nonexistent");
        assert!(result.is_err());
    }

    #[test]
    fn test_duplicate_environment() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        let original = db
            .create_environment(NewEnvironment {
                project_id: Some(project_id.clone()),
                name: "Original".to_string(),
                variables: test_vars(),
            })
            .unwrap();

        let duplicate = db
            .duplicate_environment(&original.id, "Copy of Original".to_string())
            .unwrap();

        assert_ne!(duplicate.id, original.id);
        assert_eq!(duplicate.name, "Copy of Original");
        assert_eq!(duplicate.variables.len(), original.variables.len());
    }

    #[test]
    fn test_cascade_delete_on_project() {
        let db = setup();
        let projects = db.get_all_projects().unwrap();
        let project_id = &projects[0].id;

        db.create_environment(NewEnvironment {
            project_id: Some(project_id.clone()),
            name: "Env".to_string(),
            variables: vec![],
        })
        .unwrap();

        assert_eq!(db.get_environments(Some(project_id)).unwrap().len(), 1);

        db.delete_project(project_id).unwrap();

        // Project-scoped env should be cascade deleted
        assert_eq!(db.get_environments(Some(project_id)).unwrap().len(), 0);
    }
}
