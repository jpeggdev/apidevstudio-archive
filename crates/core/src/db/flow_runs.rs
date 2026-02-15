use super::{Database, DbError};
use crate::models::{FlowRun, FlowRunStatus, FlowStepResult};
use rusqlite::{params, Row};

/// Map a database row to a FlowRun.
/// Expects columns: id, flow_id, flow_name, triggered_by, status, steps_status, started_at, completed_at.
fn flow_run_from_row(row: &Row<'_>) -> rusqlite::Result<FlowRun> {
    let steps_json: String = row.get(5)?;
    let steps_status: Vec<FlowStepResult> =
        serde_json::from_str(&steps_json).unwrap_or_default();

    Ok(FlowRun {
        id: row.get(0)?,
        flow_id: row.get(1)?,
        flow_name: row.get(2)?,
        triggered_by: row.get(3)?,
        status: FlowRunStatus::from_str(&row.get::<_, String>(4)?),
        steps_status,
        started_at: row.get(6)?,
        completed_at: row.get(7)?,
    })
}

impl Database {
    pub fn create_flow_run(&self, run: &FlowRun) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let steps_json = serde_json::to_string(&run.steps_status)?;

        conn.execute(
            "INSERT INTO flow_runs (id, flow_id, flow_name, triggered_by, status, steps_status, started_at, completed_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                &run.id,
                &run.flow_id,
                &run.flow_name,
                &run.triggered_by,
                run.status.to_string(),
                &steps_json,
                &run.started_at,
                &run.completed_at,
            ],
        )?;

        Ok(())
    }

    pub fn update_flow_run(
        &self,
        run_id: &str,
        status: &FlowRunStatus,
        steps_status: &[FlowStepResult],
        completed_at: Option<&str>,
    ) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let steps_json = serde_json::to_string(steps_status)?;

        conn.execute(
            "UPDATE flow_runs SET status = ?1, steps_status = ?2, completed_at = ?3 WHERE id = ?4",
            params![status.to_string(), &steps_json, completed_at, run_id],
        )?;

        Ok(())
    }

    pub fn get_flow_runs(&self, flow_id: &str, limit: u32) -> Result<Vec<FlowRun>, DbError> {
        let conn = self.conn.lock().unwrap();

        let mut stmt = conn.prepare(
            "SELECT id, flow_id, flow_name, triggered_by, status, steps_status, started_at, completed_at
             FROM flow_runs WHERE flow_id = ?1 ORDER BY started_at DESC LIMIT ?2",
        )?;

        let runs = stmt
            .query_map(params![flow_id, limit], flow_run_from_row)?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(runs)
    }

    pub fn get_flow_runs_for_project(
        &self,
        project_id: &str,
        limit: u32,
    ) -> Result<Vec<FlowRun>, DbError> {
        let conn = self.conn.lock().unwrap();

        let mut stmt = conn.prepare(
            "SELECT fr.id, fr.flow_id, fr.flow_name, fr.triggered_by, fr.status, fr.steps_status, fr.started_at, fr.completed_at
             FROM flow_runs fr
             INNER JOIN flows f ON fr.flow_id = f.id
             WHERE f.project_id = ?1
             ORDER BY fr.started_at DESC LIMIT ?2",
        )?;

        let runs = stmt
            .query_map(params![project_id, limit], flow_run_from_row)?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(runs)
    }

    /// Delete all flow runs for a project.
    pub fn clear_flow_runs_for_project(&self, project_id: &str) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "DELETE FROM flow_runs WHERE flow_id IN (SELECT id FROM flows WHERE project_id = ?1)",
            params![project_id],
        )?;
        Ok(())
    }

    /// Delete old flow runs, keeping only the most recent `keep` per flow.
    pub fn prune_flow_runs(&self, keep: u32) -> Result<u64, DbError> {
        let conn = self.conn.lock().unwrap();

        let rows = conn.execute(
            "DELETE FROM flow_runs WHERE id NOT IN (
                SELECT id FROM (
                    SELECT id, ROW_NUMBER() OVER (PARTITION BY flow_id ORDER BY started_at DESC) AS rn
                    FROM flow_runs
                ) WHERE rn <= ?1
            )",
            params![keep],
        )?;

        Ok(rows as u64)
    }
}
