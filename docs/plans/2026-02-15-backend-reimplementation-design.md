# Backend Reimplementation Design

**Date:** 2026-02-15
**Status:** Approved

## Context

The ui-experiments project has a complete React frontend and a complete Tauri command layer (90+ commands across 18 modules), but is missing its core dependency: the `apidevstudio-core` Rust crate. The command layer is a direct copy from the source project (`api-dev-studio/desktop`) and delegates all business logic to the core crate.

The one area of divergence is **flows**, which have evolved from a linear step model to a graph-based node/edge model in the new frontend.

## Source Projects

- **Source backend:** `/c/code/api-dev-studio/desktop/src-tauri/`
- **Core crate:** `/c/code/api-dev-studio/crates/core/`
- **Target project:** `/c/code/ui-experiments/`

## Design

### 1. Copy Core Crate

Copy `apidevstudio-core` from `/c/code/api-dev-studio/crates/core/` into `ui-experiments/crates/core/`. Update `src-tauri/Cargo.toml` to use the local path dependency.

### 2. Reconcile Overlapping Code

The target project has local `db/`, `models/`, `server/`, `mcp/`, `tunnel/`, and `error_reporting/` modules that may overlap with core crate functionality. After the core crate is in place:

- Remove local `db/*.rs` files that duplicate core's database operations
- Remove local `models/*.rs` files that duplicate core's type definitions
- Keep only Tauri-specific wrappers (managers, command handlers) that orchestrate core functionality
- Verify `server/manager.rs`, `tunnel/manager.rs`, and `mcp/manager.rs` compile against core types

### 3. Evolve Flow Model

Replace the linear `steps: Vec<FlowStep>` model with a graph-based model. Changes go in the **core crate** (shared by GUI and CLI).

**Core flow types (execution-relevant):**

```rust
pub struct Flow {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub description: String,
    pub nodes: Vec<FlowNode>,       // replaces steps
    pub edges: Vec<FlowEdge>,       // connections between nodes
    pub enabled: bool,
    pub created_at: String,
    pub updated_at: String,
}

pub struct FlowNode {
    pub id: String,
    pub node_type: FlowNodeType,    // trigger, action, branch, response
    pub config: FlowNodeConfig,     // type-specific configuration
}

pub enum FlowNodeType {
    Trigger,
    Action,
    Branch,
    Response,
}

pub struct FlowEdge {
    pub id: String,
    pub from_node: String,
    pub from_port: String,          // e.g. "success", "failure", "default"
    pub to_node: String,
    pub to_port: String,
}
```

**Visual metadata (GUI-only, separate storage):**

Node positions (x, y), dimensions, collapsed state, and other visual properties are stored separately from the core flow model. This keeps the core crate free of UI concerns. Options:
- Separate `flow_node_layout` table in the GUI's database
- JSON column on the flow record (GUI-only field ignored by CLI)

**Database migration:**
- Add `nodes TEXT` and `edges TEXT` columns to the `flows` table (or replace `steps`)
- Stored as JSON arrays

### 4. Frontend Wiring

The frontend already has:
- `src/services/tauri/` — invoke wrappers for all 18 command groups
- `src/shared/stores/` — Zustand stores for all features
- `src/shared/types/` — TypeScript interfaces

Wiring work:
- Update `src/shared/types/flow.ts` to align with new backend FlowNode/FlowEdge types
- Add conversion between core FlowNode and xyflow visual nodes (adding position/dimensions from layout storage)
- Implement the flow save mechanism (FlowToolbar save button is currently a TODO)
- Verify all other invoke calls match command signatures (expect minimal issues since both were copied from the same source)

### 5. Compilation & Verification

After all pieces are in place:
- `cargo build` in src-tauri to verify Rust compilation
- `npm run dev` to verify frontend builds
- Test key flows: create project, create endpoint, start server, capture requests

## What's NOT Changing

- The 18 Tauri command modules (already complete, identical to source)
- The React frontend components and stores
- The Tauri service layer (`src/services/tauri/`)
- ServerManager, TunnelManager, McpManager patterns (just need core types to compile against)
- Error reporting, licensing, import/export, contracts, TLS, updater, registry commands

## Risks

- **Core crate dependencies:** The crate pulls in Axum, rusqlite (bundled), reqwest, and other heavy dependencies. Build times may increase.
- **Flow model migration:** Changing the core flow model affects the CLI too. The CLI will need corresponding updates.
- **Hidden compilation issues:** Some imports or type references may have drifted between the projects despite appearing identical.

## Implementation Order

1. Copy core crate, wire Cargo.toml, attempt compilation
2. Reconcile overlapping local modules (remove duplicates)
3. Fix compilation errors
4. Evolve flow model in core crate
5. Update flow commands and database operations
6. Wire frontend flow save/load with new model
7. End-to-end verification
