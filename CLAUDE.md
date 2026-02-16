# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

API Dev Studio is a **Tauri 2.0 desktop application** for simulating, proxying, and inspecting APIs during local development. Developers point their code at `localhost:{port}` to get mock responses, proxy to real APIs, or capture webhooks. The **request feed is the primary experience** — endpoint configuration is secondary.

## Commands

```bash
# Frontend dev server
bun run vite

# Full desktop app (frontend + Rust backend)
bun run tauri dev

# Build for production
bun run tauri build

# TypeScript check (no linter configured)
npx tsc --noEmit

# Tests (vitest — infrastructure ready, few tests written)
bun run test          # single run
bun run test:watch    # watch mode

# Rust backend only
cd src-tauri && cargo build
cd src-tauri && cargo check
```

## Architecture

### Workspace Structure

```
├── src/                    # React 19 frontend (TypeScript)
├── src-tauri/              # Tauri desktop shell (Rust) — IPC commands, managers
├── crates/core/            # Shared Rust library — DB, models, HTTP server, import/export
├── crates/cli/             # Standalone CLI binary (reuses core)
└── docs-internal/          # Architecture specs (Frontend-Architexture.md, Backend-Architexture.md)
```

Three Rust crates: `apidevstudio-core` (business logic), `apidevstudio` (Tauri shell), `apidev` (CLI). The core library is the foundation — both desktop and CLI import it.

### Frontend (`src/`)

**Framework:** React 19 + Zustand + Tailwind CSS 4 + Vite 7

**Organization:** Feature-first under `src/features/`, shared code under `src/shared/`.

Key areas:
- `src/features/` — Domain modules: `feed/`, `endpoints/` (with `mock/`, `proxy/`, `webhook/` subtypes), `flows/`, `inspector/`, `terminal/`, `settings/`, `sidebar/`, `environments/`, `contracts/`, `import-export/`, `mcp/`, `tunnel/`, `licensing/`
- `src/shared/stores/` — 17 Zustand stores (one per domain). No prop drilling; components read from stores directly.
- `src/shared/tiling/` — Custom tiling window manager (recursive `TileNode` tree, flex-based splits with drag resize)
- `src/shared/types/` — TypeScript type definitions shared across features
- `src/services/tauri/` — IPC bridge layer with typed `invoke()` wrapper that tracks breadcrumbs
- `src/app/` — App shell, initialization (`useAppInit`), event subscriptions

**Path alias:** `@/` maps to `./src/` (configured in both vite.config.ts and tsconfig.json).

**Default tiling layout:** Feed (1.5x flex) | [Inspector (1.2x) / Terminal (1x)]

### Backend (`src-tauri/` + `crates/core/`)

**Stack:** Axum HTTP server + rusqlite (bundled SQLite) + Tokio async runtime

**Two databases:**
- `project.db` — Projects, endpoints, flows, environments, settings (shareable)
- `local.db` — Requests, recordings (contains auth headers — not shareable)

**IPC pattern:** All Tauri commands accept `State<>` for DB/breadcrumb access, return `Result<T, String>`, wrapped in `track_command()` for breadcrumb collection. ~70 commands organized into modules under `src-tauri/src/commands/`.

**Three managers** (each `Arc<Mutex<HashMap>>`): ServerManager, McpManager, TunnelManager.

**Critical deadlock rule:** Always drop the database lock before calling any method that acquires it.

### Flow Graph Model

Flows use a **DAG graph model** (nodes + edges), not linear steps. Node types: Trigger, Response, Branch, Action. Frontend uses `@xyflow/react` for visual editing with conversion functions `backendToXyflow()` / `xyflowToBackend()`. Drafts auto-save to localStorage; manual save commits to backend.

### UI State Persistence

UI state syncs to localStorage key `apidevstudio-ui-state` via `useStatePersistence` hook with 1-second debounce.

## Key Patterns

- **IPC calls** go through `src/services/tauri/invoke.ts` — never call Tauri's invoke directly
- **Endpoint types** are discriminated by `endpoint_type`: `mock`, `webhook`, `proxy` — each has its own config shape stored as a JSON blob in the `config` column
- **Color semantics are fixed:** GET=green, POST=blue/accent, PUT=yellow, DELETE=red, webhooks=purple, proxy=teal
- **Dark/light theme** via `data-theme` attribute on `<html>`, CSS custom properties for all colors
- **Virtual scrolling** via `react-window` for the request feed
- **SSRF validation** on all outbound requests (proxy, webhook, callbacks, remote spec fetch)
- **Breadcrumb tracking** (1000-entry ring buffer) for error reporting on both frontend and backend

## Endpoint Types

| Type | Purpose | Handler |
|------|---------|---------|
| Mock | Return fake responses (static, sequential, random, conditional) with Handlebars templates | Renders template with request context + env vars |
| Proxy | Forward to real APIs, optionally record for replay | Live mode forwards; mock mode serves recordings |
| Webhook | Capture incoming requests, optionally forward | Logs everything, auto-responds with 200 |
