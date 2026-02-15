use super::{Database, DbError};
use crate::models::{Flow, FlowEdge, FlowNode, NewFlow, UpdateFlowData};
use chrono::Utc;
use rusqlite::params;
use uuid::Uuid;

impl Database {
    pub fn create_flow(&self, new_flow: NewFlow) -> Result<Flow, DbError> {
        let conn = self.conn.lock().unwrap();

        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let nodes_json = serde_json::to_string(&new_flow.nodes)?;
        let edges_json = serde_json::to_string(&new_flow.edges)?;

        conn.execute(
            "INSERT INTO flows (id, project_id, name, description, nodes, edges, enabled, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                &id,
                &new_flow.project_id,
                &new_flow.name,
                &new_flow.description,
                &nodes_json,
                &edges_json,
                false,
                &now,
                &now,
            ],
        )?;

        Ok(Flow {
            id,
            project_id: new_flow.project_id,
            name: new_flow.name,
            description: new_flow.description,
            nodes: new_flow.nodes,
            edges: new_flow.edges,
            enabled: false,
            created_at: now.clone(),
            updated_at: now,
        })
    }

    pub fn get_flow(&self, id: impl AsRef<str>) -> Result<Flow, DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, name, description, nodes, edges, enabled, created_at, updated_at
             FROM flows WHERE id = ?1",
        )?;

        let flow = stmt
            .query_row(params![id], |row| {
                let nodes_json: String = row.get(4)?;
                let nodes: Vec<FlowNode> =
                    serde_json::from_str(&nodes_json).map_err(|e| {
                        rusqlite::Error::FromSqlConversionFailure(
                            4,
                            rusqlite::types::Type::Text,
                            Box::new(e),
                        )
                    })?;

                let edges_json: String = row.get(5)?;
                let edges: Vec<FlowEdge> =
                    serde_json::from_str(&edges_json).map_err(|e| {
                        rusqlite::Error::FromSqlConversionFailure(
                            5,
                            rusqlite::types::Type::Text,
                            Box::new(e),
                        )
                    })?;

                Ok(Flow {
                    id: row.get(0)?,
                    project_id: row.get(1)?,
                    name: row.get(2)?,
                    description: row.get(3)?,
                    nodes,
                    edges,
                    enabled: row.get(6)?,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                })
            })
            .map_err(|e| match e {
                rusqlite::Error::QueryReturnedNoRows => DbError::FlowNotFound(id.to_string()),
                e => DbError::Sqlite(e),
            })?;

        Ok(flow)
    }

    pub fn get_flows(&self, project_id: impl AsRef<str>) -> Result<Vec<Flow>, DbError> {
        let conn = self.conn.lock().unwrap();
        let project_id = project_id.as_ref();

        let mut stmt = conn.prepare(
            "SELECT id, project_id, name, description, nodes, edges, enabled, created_at, updated_at
             FROM flows WHERE project_id = ?1 ORDER BY created_at ASC",
        )?;

        let flows = stmt
            .query_map(params![project_id], |row| {
                let nodes_json: String = row.get(4)?;
                let nodes: Vec<FlowNode> =
                    serde_json::from_str(&nodes_json).map_err(|e| {
                        rusqlite::Error::FromSqlConversionFailure(
                            4,
                            rusqlite::types::Type::Text,
                            Box::new(e),
                        )
                    })?;

                let edges_json: String = row.get(5)?;
                let edges: Vec<FlowEdge> =
                    serde_json::from_str(&edges_json).map_err(|e| {
                        rusqlite::Error::FromSqlConversionFailure(
                            5,
                            rusqlite::types::Type::Text,
                            Box::new(e),
                        )
                    })?;

                Ok(Flow {
                    id: row.get(0)?,
                    project_id: row.get(1)?,
                    name: row.get(2)?,
                    description: row.get(3)?,
                    nodes,
                    edges,
                    enabled: row.get(6)?,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(flows)
    }

    pub fn update_flow(
        &self,
        id: impl AsRef<str>,
        data: UpdateFlowData,
    ) -> Result<Flow, DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        // Check if flow exists
        drop(conn);
        let _ = self.get_flow(id)?;
        let conn = self.conn.lock().unwrap();

        let updated_at = Utc::now().to_rfc3339();

        let mut updates = Vec::new();
        let mut param_values: Vec<Box<dyn rusqlite::ToSql>> = Vec::new();

        if let Some(name) = &data.name {
            updates.push("name = ?");
            param_values.push(Box::new(name.clone()));
        }
        if let Some(description) = &data.description {
            updates.push("description = ?");
            param_values.push(Box::new(description.clone()));
        }
        if let Some(nodes) = &data.nodes {
            updates.push("nodes = ?");
            let nodes_json = serde_json::to_string(nodes)?;
            param_values.push(Box::new(nodes_json));
        }
        if let Some(edges) = &data.edges {
            updates.push("edges = ?");
            let edges_json = serde_json::to_string(edges)?;
            param_values.push(Box::new(edges_json));
        }
        if let Some(enabled) = data.enabled {
            updates.push("enabled = ?");
            param_values.push(Box::new(enabled));
        }

        if !updates.is_empty() {
            updates.push("updated_at = ?");
            param_values.push(Box::new(updated_at));

            let set_clause = updates
                .iter()
                .enumerate()
                .map(|(i, field)| field.replace("?", &format!("?{}", i + 1)))
                .collect::<Vec<_>>()
                .join(", ");

            let query = format!(
                "UPDATE flows SET {} WHERE id = ?{}",
                set_clause,
                param_values.len() + 1
            );
            param_values.push(Box::new(id.to_string()));

            let params_refs: Vec<&dyn rusqlite::ToSql> =
                param_values.iter().map(|p| p.as_ref()).collect();

            conn.execute(&query, params_refs.as_slice())?;
        }

        drop(conn);
        self.get_flow(id)
    }

    pub fn delete_flow(&self, id: impl AsRef<str>) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let id = id.as_ref();

        let rows_affected = conn.execute("DELETE FROM flows WHERE id = ?1", params![id])?;

        if rows_affected == 0 {
            return Err(DbError::FlowNotFound(id.to_string()));
        }

        Ok(())
    }
}
