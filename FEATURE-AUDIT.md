# Feature Audit — API Dev Studio Frontend

**Audit date:** 2026-03-20  
**Scope:** `src/features/` (16 features), `src/services/tauri/` (IPC bridge), `src/shared/stores/` (Zustand), `src-tauri/src/commands/` (Rust)

---

## Executive Summary

The frontend is **surprisingly well-wired**. 13 of 16 features have real IPC plumbing to Rust commands. The main gaps are:

1. **TLS/HTTPS** — Rust commands + TS service layer exist, but **zero** frontend UI or store consumers
2. **Registry** — Two Rust commands (`import_from_registry`, `report_registry_import`) with **no** TS service layer or UI
3. **Updater** — Three Rust commands (`check_for_updates`, `download_update`, `install_update`) with **no** TS service layer (settings UI stores update *preferences* but can't trigger actual updates)
4. **Docs** — Pure placeholder component, no backend integration
5. Several IPC commands are wired in the service layer but **never called** from stores/components

---

## Feature-by-Feature Breakdown

| # | Feature | IPC Status | UI Status | Verdict |
|---|---------|-----------|-----------|---------|
| 1 | **endpoints** | ✅ Fully wired | ✅ Complete (2,255 LOC) | Production-ready |
| 2 | **projects** | ✅ Fully wired | ✅ Complete | Production-ready |
| 3 | **feed** | ✅ Fully wired | ✅ Complete | Production-ready |
| 4 | **inspector** | ✅ Fully wired | ✅ Complete (451 LOC) | Production-ready |
| 5 | **environments** | ✅ Fully wired | ✅ Complete | Production-ready |
| 6 | **settings** | ✅ Fully wired | ✅ Complete (765 LOC) | Production-ready |
| 7 | **import-export** | ✅ Fully wired | ✅ Complete (1,265 LOC) | Production-ready |
| 8 | **recordings** | ✅ Fully wired | ✅ Complete (670 LOC) | Production-ready |
| 9 | **flows** | ✅ Fully wired | ✅ Complete (342 LOC) | Production-ready |
| 10 | **tunnel** | ✅ Fully wired | ✅ Complete (188 LOC) | Production-ready |
| 11 | **mcp** | ✅ Fully wired | ✅ Complete (160 LOC) | Production-ready |
| 12 | **licensing** | ✅ Fully wired | ✅ Complete (109 LOC) | Production-ready |
| 13 | **contracts** | ✅ Fully wired | ✅ Complete (93 LOC) | Production-ready |
| 14 | **command-palette** | ⬜ N/A (UI-only) | ✅ Complete (179 LOC) | Production-ready |
| 15 | **terminal** | ⬜ N/A (client-side only) | ✅ Complete (144 LOC) | Working but limited |
| 16 | **docs** | ❌ None | ❌ Placeholder | Not started |

---

## Detailed Feature Notes

### 1. Endpoints (✅ Complete)
- Full CRUD via `endpointCommands` → Rust
- Complex wire-format transformations for Mock/Proxy/Webhook configs
- Mock config panel, proxy config, webhook config, headers editor, variations, callbacks all built out
- Has test endpoint button, create/delete dialogs
- **Tests exist** for mock/proxy config panels and delete dialog

### 2. Projects (✅ Complete)
- Full CRUD + duplicate, archive/unarchive via `projectCommands` → Rust
- Active project persisted to localStorage
- Create/edit/delete dialogs built
- **Tests exist** for dialogs

### 3. Feed (✅ Complete)
- Real-time request list via `requestCommands.list` → Rust
- Client-side filtering (method, status, search)
- Star/unstar requests, delete all
- Feed toolbar with type/error filters

### 4. Inspector (✅ Complete)
- Loads full request detail via `requestCommands.get` → Rust
- Tabs: Overview, Request, Response, Matched Rule
- JSON viewer, key-value grid, badges

### 5. Environments (✅ Complete)
- Full CRUD + duplicate, set active via `environmentCommands` → Rust
- Variable editor with enable/disable per variable
- Resolved variables (global + active overlay)
- List view + detail view

### 6. Settings (✅ Complete)
- All settings load/save via `settingsCommands` → Rust
- Theme switching, color schemes, start-on-boot, zoom
- Error reports panel (loads, views, deletes reports via `errorCommands`)
- Update preferences (auto-download, auto-install) are stored but **actual update triggering is not wired** (see Updater gap below)
- **No TLS/certificate management UI** despite Rust commands existing

### 7. Import/Export (✅ Complete)
- **Import:** OpenAPI, Postman, cURL, JSON endpoints, project archives — all wired
- **Export:** OpenAPI (JSON/YAML), project archives, Docker packages — all wired
- Multi-step wizard UI with preview, progress, results
- File picker integration

### 8. Recordings (✅ Complete)
- Session-based recording list via `recordingCommands` → Rust
- Expand/collapse sessions, view individual recordings
- Replay dialog (calls `recordingCommands.replay`)
- Generate mock from recordings dialog (calls `recordingCommands.generateMock`)
- Delete individual recordings and sessions

### 9. Flows (✅ Complete)
- CRUD + activate/deactivate via `flowCommands` → Rust
- Visual flow editor with node types: Trigger, Action, Branch, Response
- Flow toolbar

### 10. Tunnel (✅ Complete)
- Start/stop/status via `tunnelCommands` → Rust
- Provider detection (cloudflared, ngrok)
- Auto-download cloudflared
- Public URL display

### 11. MCP Server (✅ Complete)
- Start/stop/status via `mcpCommands` → Rust
- Log viewer with inspector
- Status indicator

### 12. Licensing (✅ Complete)
- License info + activation via `licenseCommands` → Rust
- Key and email activation forms
- License gate component for feature gating
- `canUse()` helper (currently just checks `tier === 'pro'`)

### 13. Contracts (✅ Complete)
- Loads contract status + drift check via `contractCommands` → Rust
- Displays pass/fail/warn/skip stats
- Shows validation results and drift status
- **Note:** `setSpec` is in the store but no UI button to trigger it yet

### 14. Command Palette (✅ UI-Only)
- Client-side command search, no IPC needed
- Keyboard shortcut (Ctrl+K)

### 15. Terminal (⚠️ Limited)
- Client-side only — **no IPC to any backend**
- Has 4 commands: `help`, `status`, `clear`, `feed`
- Reads from other Zustand stores (server status, feed) — not from backend directly
- Could be extended to call backend commands

### 16. Docs (❌ Placeholder)
- 14-line component showing "Documentation will be available once markdown files are bundled"
- No backend, no content, no IPC

---

## IPC Commands: Wired But Never Called

These exist in `src/services/tauri/` and are exported, but no store or component actually invokes them:

| Service File | Command | Notes |
|-------------|---------|-------|
| `contracts.ts` | `validateRequest()` | Store only uses `getStatus`, `checkDrift`, `setSpec` |
| `contracts.ts` | `validateEndpoint()` | Not called anywhere |
| `contracts.ts` | `importFromUrl()` | Not called anywhere |
| `endpoints.ts` | `restore()` | Not called from any store/component |
| `endpoints.ts` | `restoreMany()` | Not called from any store/component |
| `endpoints.ts` | `findByMethodPath()` | Not called from any store/component |
| `endpoints.ts` | `get()` (single) | Not called (only `list` is used) |
| `projects.ts` | `restore()` | Not called from any store/component |
| `projects.ts` | `updateRunningStatus()` | Not called from any store/component |
| `projects.ts` | `get()` (single) | Not called (only `list` is used) |
| `requests.ts` | `log()` | Not called (server logs requests internally) |
| `requests.ts` | `delete()` (selective) | Only `deleteAll` is called |
| `recordings.ts` | `get()` (by endpoint) | Store uses `getSessions`/`getSessionRecordings` instead |
| `recordings.ts` | `count()` | Not called |
| `recordings.ts` | `countBatch()` | Not called |
| `recordings.ts` | `deleteAll()` (by endpoint) | Store deletes individually by session |
| `recordings.ts` | `log()` | Not called (server logs recordings internally) |
| `flows.ts` | `trigger()` | Not called — manual flow triggering not exposed in UI |
| `flows.ts` | `getRuns()` | Not called — flow run history not shown in UI |
| `flows.ts` | `getProjectRuns()` | Not called |
| `flows.ts` | `clearProjectRuns()` | Not called |
| `server.ts` | `checkPort()` | Not called |
| `server.ts` | `findAvailablePort()` | Not called |
| `license.ts` | `clear()` | Not called — no "deactivate license" UI |
| `license.ts` | `checkStatus()` | Not called |
| `settings.ts` | `getStartOnBootStatus()` | Not called |
| `mcp.ts` | `isRunning()` | Store uses `getStatus()` instead |
| `tls.ts` | `getStatus()` | **Zero consumers** — entire TLS service unused |
| `tls.ts` | `generate()` | **Zero consumers** |
| `tls.ts` | `getTrustInstructions()` | **Zero consumers** |
| `errors.ts` | `markSubmitted()` | Not called |

---

## Rust Commands With No Frontend Whatsoever

These Rust commands have **no** corresponding TypeScript service wrapper:

| Rust File | Command | What It Does |
|-----------|---------|-------------|
| `registry.rs` | `import_from_registry` | Import API from registry |
| `registry.rs` | `report_registry_import` | Report import analytics |
| `updater.rs` | `check_for_updates` | Check for app updates |
| `updater.rs` | `download_update` | Download available update |
| `updater.rs` | `install_update` | Install downloaded update |

---

## Gap Analysis: Backend Capabilities Not Exposed in UI

### Critical Gaps
1. **TLS/HTTPS Certificate Management** — Full Rust implementation (generate, status, trust instructions) + TS service layer, but no UI anywhere. Users can't enable HTTPS on their mock servers.
2. **API Registry** — Rust can import from a registry, but there's no browse/search/import UI. This could be a major discovery feature.
3. **App Updater** — Rust can check/download/install updates, but no UI or service layer exists. Settings stores update *preferences* about auto-updates but can't trigger them.

### Medium Gaps
4. **Flow Runs/History** — Backend stores flow execution history and supports `trigger`, `getRuns`, `getProjectRuns`, `clearProjectRuns`. UI has no way to view run history or manually trigger flows.
5. **Contract Management** — UI shows contract status but has no way to set/change the spec file, validate individual requests/endpoints, or import from URL. The store has `setSpec` but no UI calls it.
6. **Selective Request Deletion** — Backend supports deleting specific request IDs, but UI only exposes "delete all."
7. **License Deactivation** — Backend supports `clear_license` but UI has no deactivation button.
8. **Port Validation** — Backend has `check_port_available` and `find_available_port` but project creation doesn't use them.

### Minor Gaps
9. **Endpoint Restore** — Backend supports undo-delete for endpoints and projects, but no UI undo mechanism exists.
10. **Recording Counts** — Backend can batch-count recordings per endpoint, useful for endpoint list badges.
11. **Error Report Submission Tracking** — `markSubmitted` exists but isn't called.

---

## Summary Stats

| Metric | Count |
|--------|-------|
| Total features | 16 |
| Fully wired to IPC | 13 |
| UI-only (no IPC needed) | 2 |
| Placeholder/not started | 1 |
| Rust commands (total) | ~75 |
| TS service wrappers | ~68 |
| Rust commands with no TS wrapper | 5 |
| TS wrappers never called | ~30 |
| Feature LOC (total .tsx/.ts in features/) | ~7,500+ |

---

## Recommendations (Priority Order)

1. **Wire up TLS UI** — The backend is ready. Add a certificate panel in Settings or per-project.
2. **Wire up Updater** — Add `src/services/tauri/updater.ts` and a check-for-updates button in Settings.
3. **Add flow run history** — The data is there, just needs a list view.
4. **Add contract spec management UI** — Button to set/import spec, validate on demand.
5. **Add registry browser** — Wire `import_from_registry` with a search/browse UI.
6. **Use port validation** — Call `checkPort`/`findAvailablePort` during project creation.
7. **Add selective request deletion** — Multi-select in feed with bulk delete.
8. **Clean up unused wrappers** — Either wire them to UI or remove dead code. ~30 unused TS→Rust bindings is tech debt.
