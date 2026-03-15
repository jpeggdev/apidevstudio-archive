# Unwired UI Gaps — Commands Without UI Triggers

Analysis date: 2026-03-15

Similar to how Delete Endpoint wasn't wired to a context menu or inspector button (fixed in c0e74a9), these IPC commands exist but have no UI trigger.

---

## Critical: Flows (entire feature barely wired)

The sidebar lists "Flows" as a section but `MainPanels.tsx` has no case to render it. Key flow actions have no UI at all.

| Gap | IPC Command | Store Action | Expected UI Location |
|-----|------------|--------------|---------------------|
| No sidebar content for flows | — | — | `MainPanels.tsx` MainViewContent() |
| No enable/disable toggle | `flowCommands.activate/deactivate` | `flowStore.toggleEnabled()` exists but nothing calls it | Flow list item toggle or toolbar |
| No "Run Flow" button | `flowCommands.trigger` | Not defined | Flow toolbar or context menu |
| No run history view | `flowCommands.getRuns / getProjectRuns` | Not defined | Flow detail panel tab |
| No clear history action | `flowCommands.clearProjectRuns` | Not defined | Run history panel |

**Key files:**
- `src/services/tauri/flows.ts` — IPC commands
- `src/shared/stores/flowStore.ts` — partial store
- `src/app/MainPanels.tsx` — missing render case

---

## High: Projects

| Gap | IPC Command | Store Action | Expected UI Location |
|-----|------------|--------------|---------------------|
| No "Duplicate Project" | `projectCommands.duplicate(sourceId, newName)` | Not defined | Project dropdown context menu or settings |
| No "Archive Project" | `projectCommands.archive(id)` | Not defined | Project context menu or settings |
| No "Unarchive Project" | `projectCommands.unarchive(id)` | Not defined | Archived projects list |

**Key files:**
- `src/services/tauri/projects.ts:35-42` — IPC commands
- `src/shared/stores/projectStore.ts` — missing store actions

---

## High: Contracts

The entire validation and spec-import workflow has backend support but zero UI.

| Gap | IPC Command | Store Action | Expected UI Location |
|-----|------------|--------------|---------------------|
| No "Set Spec" UI | `contractCommands.setSpec(projectId, specPath)` | `contractStore.setSpec()` exists but not called | Contract panel settings/upload button |
| No "Import from URL" | `contractCommands.importFromUrl(projectId, url)` | Not defined | Contract panel import dialog |
| No "Validate Request" | `contractCommands.validateRequest(projectId, requestId)` | Not defined | Request context menu in feed/inspector |
| No "Validate Endpoint" | `contractCommands.validateEndpoint(projectId, endpointId)` | Not defined | Endpoint context menu |

**Key files:**
- `src/services/tauri/contracts.ts:35-48` — IPC commands
- `src/shared/stores/contractStore.ts` — partial store

---

## Medium: Environments

| Gap | IPC Command | Store Action | Expected UI Location |
|-----|------------|--------------|---------------------|
| No "Duplicate Environment" button | `environmentCommands.duplicate(id, newName)` | `environmentStore.duplicate()` exists but not called | Context menu on environment list item, or button in EnvironmentDetailView header (has delete but no duplicate) |

**Key files:**
- `src/services/tauri/environments.ts:37-38` — IPC command
- `src/shared/stores/environmentStore.ts:75-79` — store action
- `src/features/environments/EnvironmentDetailView.tsx` — missing button

---

## Medium: Endpoints

| Gap | IPC Command | Store Action | Expected UI Location |
|-----|------------|--------------|---------------------|
| No restore/undo after delete | `endpointCommands.restore(endpoint)` | Not defined | Toast with undo action, or trash/archive view |
| No batch restore | `endpointCommands.restoreMany(projectId, endpoints)` | Not defined | Trash/archive view |

**Key files:**
- `src/services/tauri/endpoints.ts:194-202` — IPC commands
- `src/shared/stores/endpointStore.ts` — missing store actions
