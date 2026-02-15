# Backend Reimplementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Integrate the `apidevstudio-core` crate into ui-experiments, reconcile overlapping modules, evolve the flow model from linear steps to graph-based nodes/edges, and wire the frontend.

**Architecture:** Copy the core crate locally, remove duplicate local DB/model modules that the core already provides, update Cargo.toml to use the local path, then evolve the flow model. The command layer is already complete and identical to the source project.

**Tech Stack:** Rust (Tauri 2.10, apidevstudio-core, SQLite), React 19 + TypeScript, Zustand, xyflow

---

### Task 1: Copy Core Crate Into Repository

**Files:**
- Create: `crates/core/` (entire directory tree from source)
- Modify: `src-tauri/Cargo.toml`

**Step 1: Copy the core crate**

```bash
cp -r /c/code/api-dev-studio/crates/core /c/code/ui-experiments/crates/core
```

**Step 2: Update Cargo.toml path dependency**

In `src-tauri/Cargo.toml`, change line 16 from:
```toml
apidevstudio-core = { path = "../../api-dev-studio/desktop/crates/core" }
```
to:
```toml
apidevstudio-core = { path = "../crates/core" }
```

**Step 3: Verify the crate resolves**

Run: `cd src-tauri && cargo check --message-format=short 2>&1 | head -50`

Expected: Dependency resolution succeeds. There may be compilation errors from overlapping modules — that's expected and addressed in Task 2.

**Step 4: Commit**

```bash
git add crates/core src-tauri/Cargo.toml
git commit -m "feat: add apidevstudio-core crate as local dependency"
```

---

### Task 2: Reconcile Overlapping Local Modules

The target project has local `db/`, `models/`, `server/`, `mcp/`, `tunnel/`, and `error_reporting/` modules. Some of these duplicate what the core crate provides. We need to determine which local files are wrappers (keep) vs duplicates (remove).

**Key principle:** The core crate provides `Database`, `LocalDatabase`, all models, server, MCP, import/export, validation, TLS, templates. The local code should only contain:
- Tauri-specific managers (`ServerManager`, `TunnelManager`, `McpManager`)
- Tauri command handlers (`commands/*.rs`)
- Error reporting infrastructure (breadcrumbs, panic handler, report storage)
- The `db.rs` / `models.rs` wrapper files IF they add Tauri-specific types

**Step 1: Analyze each local module for overlap**

For each file in `src-tauri/src/db/`, `src-tauri/src/models/`, check if it redefines types or methods that already exist in the core crate. Read each file and compare against the core crate's exports in `lib.rs`.

**Step 2: Remove duplicate files**

Remove any local `db/*.rs` files that re-implement core's Database methods. Remove any local `models/*.rs` files that re-define core's model structs. Update `db.rs` and `models.rs` module files to re-export from core instead.

If `db.rs` is a thin wrapper that adds a `Database` struct around core's `Database`, determine if the commands import from the local wrapper or from core directly. If commands use `apidevstudio_core::Database`, the local wrapper may be unnecessary.

If `db.rs` defines its own `DbError` that differs from core's `DbError`, reconcile — prefer core's version unless the local one adds Tauri-specific variants.

**Step 3: Fix imports across command modules**

After removing duplicates, update any `use crate::db::*` or `use crate::models::*` imports in `commands/*.rs` to point at the correct source (either core re-exports or remaining local types).

**Step 4: Attempt compilation**

Run: `cd src-tauri && cargo check --message-format=short 2>&1 | head -100`

Fix errors iteratively. Common issues:
- Duplicate type definitions (same struct in core and local)
- Import path mismatches
- Missing re-exports

**Step 5: Commit**

```bash
git add -A src-tauri/src/
git commit -m "refactor: remove modules duplicated by core crate"
```

---

### Task 3: Fix Remaining Compilation Errors

After Task 2, there will likely be remaining compilation errors. This task is iterative.

**Step 1: Run cargo check and categorize errors**

```bash
cd src-tauri && cargo check 2>&1
```

Group errors by category:
- Missing imports → fix import paths
- Type mismatches → align with core's type definitions
- Missing trait implementations → add derives or impls
- Feature flag issues → update Cargo.toml features

**Step 2: Fix errors one category at a time**

Work through errors systematically. After each fix, re-run `cargo check` to verify progress.

**Step 3: Verify clean compilation**

Run: `cd src-tauri && cargo check`
Expected: `Finished` with no errors.

**Step 4: Commit**

```bash
git add -A src-tauri/
git commit -m "fix: resolve compilation errors after core crate integration"
```

---

### Task 4: Evolve Flow Model — Core Types

Replace the linear `steps` model with graph-based `nodes` + `edges` in the core crate.

**Files:**
- Modify: `crates/core/src/models/flow.rs`

**Step 1: Define new core flow types**

Replace `FlowStep`, `FlowTrigger`, `FlowAction` with graph-based types. Keep `FlowRun`, `FlowRunStatus`, `FlowStepResult`, `StepStatus` as-is (execution tracking doesn't change).

Add to `crates/core/src/models/flow.rs`:

```rust
/// A node in the flow graph. Contains execution-relevant data only.
/// Visual properties (position, dimensions) are stored separately by the GUI.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FlowNode {
    pub id: String,
    pub node_type: FlowNodeType,
    pub config: FlowNodeConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FlowNodeType {
    Trigger,
    Action,
    Branch,
    Response,
}

/// Type-specific configuration for each node kind.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum FlowNodeConfig {
    Trigger {
        method: String,
        path: String,
    },
    Action {
        target_url: Option<String>,
        delay_ms: Option<u64>,
    },
    Branch {
        variations: Vec<FlowVariation>,
    },
    Response {
        status_code: u16,
        headers: Option<serde_json::Value>,
        body: Option<String>,
        delay_ms: Option<u64>,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FlowVariation {
    pub id: String,
    pub label: String,
    pub weight: f64,
    pub status: u16,
    pub delay_ms: Option<u64>,
}

/// A directed edge connecting two nodes in the flow graph.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FlowEdge {
    pub id: String,
    pub from_node: String,
    pub from_port: String,
    pub to_node: String,
    pub to_port: String,
}
```

Update the `Flow` struct:
```rust
pub struct Flow {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub description: String,
    pub nodes: Vec<FlowNode>,    // was: steps: Vec<FlowStep>
    pub edges: Vec<FlowEdge>,    // new
    pub enabled: bool,
    pub created_at: String,
    pub updated_at: String,
}
```

Update `NewFlow` and `UpdateFlowData` to match:
```rust
pub struct NewFlow {
    pub project_id: String,
    pub name: String,
    pub description: String,
    pub nodes: Vec<FlowNode>,
    pub edges: Vec<FlowEdge>,
}

pub struct UpdateFlowData {
    pub name: Option<String>,
    pub description: Option<String>,
    pub nodes: Option<Vec<FlowNode>>,
    pub edges: Option<Vec<FlowEdge>>,
    pub enabled: Option<bool>,
}
```

Remove `FlowStep`, `FlowTrigger`, `FlowAction` (replaced by graph types).

**Step 2: Commit**

```bash
git add crates/core/src/models/flow.rs
git commit -m "feat: evolve flow model from linear steps to graph nodes/edges"
```

---

### Task 5: Evolve Flow Model — Database Layer

Update the core crate's database schema and CRUD operations to use nodes/edges.

**Files:**
- Modify: `crates/core/src/db/schema.rs`
- Modify: `crates/core/src/db/flows.rs`

**Step 1: Update schema migration**

In `schema.rs`, add a migration that:
1. Adds `nodes TEXT NOT NULL DEFAULT '[]'` column to flows table
2. Adds `edges TEXT NOT NULL DEFAULT '[]'` column to flows table
3. For existing data: converts `steps` JSON to empty nodes/edges (or drops steps data)

```rust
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
```

Also update the CREATE TABLE statement for fresh installs to use `nodes` and `edges` instead of `steps`.

**Step 2: Update flows.rs CRUD operations**

In `db/flows.rs`, update all methods:
- `create_flow`: serialize `nodes` and `edges` instead of `steps`
- `get_flow` / `get_flows`: deserialize `nodes` and `edges` columns
- `update_flow`: handle `nodes` and `edges` in the dynamic update builder

**Step 3: Verify core crate compiles**

```bash
cd crates/core && cargo check
```

**Step 4: Commit**

```bash
git add crates/core/src/db/
git commit -m "feat: update flow database layer for graph model"
```

---

### Task 6: Update Flow Commands and Server Integration

Update the Tauri command layer and server manager to work with the new flow model.

**Files:**
- Modify: `src-tauri/src/commands/flows.rs`
- Modify: `src-tauri/src/server/manager.rs` (if it references FlowStep)

**Step 1: Update command signatures**

The flow commands in `commands/flows.rs` already use `NewFlow` and `UpdateFlowData` from the core crate. Since we changed those types, the commands should compile without signature changes — they just pass through.

Check if any command does business logic on `flow.steps` (e.g., `trigger_flow` validates enabled status). If so, update to use `flow.nodes`.

**Step 2: Update server manager**

Check if `server/manager.rs` references `FlowStep`, `FlowTrigger`, or `FlowAction`. If so, update to the new graph types. The server's flow execution engine will need to traverse nodes/edges instead of iterating steps.

**Step 3: Verify compilation**

```bash
cd src-tauri && cargo check
```

**Step 4: Commit**

```bash
git add src-tauri/src/
git commit -m "feat: update flow commands and server for graph model"
```

---

### Task 7: Update Frontend Flow Types and Service Layer

Update the TypeScript types and Tauri invoke wrappers to match the new backend model.

**Files:**
- Modify: `src/shared/types/flow.ts`
- Modify: `src/services/tauri/flows.ts`

**Step 1: Update flow.ts types**

Replace `FlowStep`, `FlowTrigger`, `FlowAction` with the new graph types that mirror Rust:

```typescript
export type NodeType = 'trigger' | 'response' | 'branch' | 'action';

export interface FlowNode {
  id: string;
  node_type: NodeType;
  config: FlowNodeConfig;
}

export type FlowNodeConfig =
  | { type: 'trigger'; method: string; path: string }
  | { type: 'action'; target_url: string | null; delay_ms: number | null }
  | { type: 'branch'; variations: FlowVariation[] }
  | { type: 'response'; status_code: number; headers: Record<string, string> | null; body: string | null; delay_ms: number | null };

export interface FlowEdge {
  id: string;
  from_node: string;
  from_port: string;
  to_node: string;
  to_port: string;
}

export interface Flow {
  id: string;
  project_id: string;
  name: string;
  description: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  enabled: boolean;
  created_at: string;
  updated_at: string;
}
```

Keep `FlowDraft`, `FlowNodeData` (visual metadata), `FlowConnection`, `FlowVariation`, `DelayConfig` as-is — these are GUI-only types.

Update `FlowRun` if needed (check if `steps_status` field name should change).

**Step 2: Update flows.ts service layer**

```typescript
export interface NewFlow {
  project_id: string;
  name: string;
  description: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
}

export interface UpdateFlowData {
  name?: string;
  description?: string;
  nodes?: FlowNode[];
  edges?: FlowEdge[];
  enabled?: boolean;
}
```

**Step 3: Fix any TypeScript compilation errors**

```bash
npx tsc --noEmit 2>&1 | head -50
```

Fix imports and type references in components that use `FlowStep` (will need to use `FlowNode` instead).

**Step 4: Commit**

```bash
git add src/shared/types/flow.ts src/services/tauri/flows.ts
git commit -m "feat: update frontend flow types to graph model"
```

---

### Task 8: Wire Flow Visualizer to Backend

Connect the xyflow visualizer to load/save flows via the backend instead of only using localStorage drafts.

**Files:**
- Modify: `src/shared/stores/flowStore.ts`
- Modify: `src/features/flows/FlowVisualizer.tsx`
- Modify: `src/features/flows/FlowToolbar.tsx` (save button)

**Step 1: Update flowStore to convert between backend FlowNode and xyflow nodes**

Add conversion functions:
- `backendToXyflow(flow: Flow): { nodes: XyNode[], edges: XyEdge[] }` — converts backend `FlowNode[]` + `FlowEdge[]` to xyflow format, loading visual positions from draft storage or using auto-layout defaults
- `xyflowToBackend(nodes: XyNode[], edges: XyEdge[]): { nodes: FlowNode[], edges: FlowEdge[] }` — extracts core data from xyflow nodes, stripping visual metadata

**Step 2: Load flow nodes from backend when a flow is selected**

In `setActiveFlow()` or the FlowVisualizer mount, convert `flow.nodes` and `flow.edges` to xyflow format and initialize the canvas.

**Step 3: Implement save mechanism**

Wire the FlowToolbar save button to:
1. Convert current xyflow nodes/edges to backend format via `xyflowToBackend()`
2. Call `flowCommands.update(flowId, { nodes, edges })`
3. Save visual positions to draft storage (localStorage or a separate visual metadata store)

**Step 4: Verify the round-trip**

Manual test: create a flow, add nodes, save, reload — nodes should persist with positions.

**Step 5: Commit**

```bash
git add src/shared/stores/flowStore.ts src/features/flows/
git commit -m "feat: wire flow visualizer to backend save/load"
```

---

### Task 9: End-to-End Verification

**Step 1: Build the Rust backend**

```bash
cd src-tauri && cargo build
```
Expected: Clean build, no errors.

**Step 2: Build the frontend**

```bash
npm run build
```
Expected: Clean build, no TypeScript errors.

**Step 3: Run the Tauri dev server**

```bash
npm run tauri dev
```

**Step 4: Smoke test key features**

- Create a project
- Create a mock endpoint
- Start the server
- Send a request, verify it appears in the feed
- Create a flow with nodes
- Save and reload the flow
- Open settings

**Step 5: Commit any final fixes**

```bash
git add -A
git commit -m "fix: address issues found during e2e verification"
```

---

## Notes

- **Tasks 1-3** are the critical path — getting the core crate integrated and compiling.
- **Task 2** is the most uncertain — the extent of overlap between local modules and core won't be fully clear until we read each file.
- **Tasks 4-6** (flow model evolution) can be done after the basic integration is working, since the existing flow commands will compile with the old model initially.
- **Task 7-8** are frontend-only and can be parallelized with backend work.
- **The flow execution engine** (how the server actually runs flows) is NOT in scope here — that's a separate concern within the core crate's `server/` module and would need its own task to adapt to the graph model.
