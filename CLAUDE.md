# API Dev Studio -- Frontend Rebuild

## What This Is

Tauri 2.10 desktop app for local API mocking, proxying, and webhook capture. The Rust backend is built. This project rebuilds the React frontend from scratch using shadcn/ui while keeping the IPC service layer and TypeScript types as the contract with the backend.

## Architecture

```
React 19 + shadcn/ui (Frontend -- THIS IS WHAT WE'RE BUILDING)
    |
    | Tauri IPC (invoke/emit, ~70 commands)
    |
Tauri Desktop Layer (Rust) -- ALREADY BUILT
    |
Core Library (Rust, shared) -- ALREADY BUILT
    |
CLI Binary (Rust) -- ALREADY BUILT
```

## What We Keep (DO NOT DELETE)

- `src/services/tauri/` (17 files) -- Typed IPC command wrappers for all ~70 backend commands
- `src/shared/types/` (7 files) -- TypeScript types matching Rust models

These are the contract with the backend. Read them to understand what commands exist and what types are used.

## What We Rebuild (DELETE EVERYTHING ELSE IN src/)

All UI components, stores, layout, app shell, hooks, CSS. Built fresh with shadcn/ui.

## Tech Stack

| Layer | Choice |
|-|-|
| Components | shadcn/ui + Radix primitives |
| Styling | Tailwind CSS 4 |
| State | Zustand 5 |
| Panels | react-resizable-panels |
| Flow editor | @xyflow/react |
| Virtual scroll | react-window |
| Build | Vite 7 |
| Test | Vitest |

## Commands

```bash
pnpm install          # Install dependencies
pnpm dev              # Vite dev server (frontend only, no Tauri)
pnpm tauri dev        # Full Tauri dev (frontend + backend)
pnpm build            # Vite production build
pnpm tauri build      # Full production build
pnpm test             # Run Vitest
pnpm dlx shadcn@latest add <component>  # Add shadcn component
```

## Key Paths

```
application/
  src/
    app/                    # App shell, providers, initialization
    features/               # One folder per feature (self-contained)
    shared/
      components/ui/        # shadcn/ui components
      stores/               # Zustand stores (one per domain)
      types/                # TypeScript types (KEPT -- read-only)
      hooks/                # Shared React hooks
      lib/                  # Utilities (cn(), etc.)
    services/
      tauri/                # IPC bridge layer (KEPT -- read-only)
  src-tauri/                # Rust backend (DO NOT MODIFY unless needed for events)
  crates/core/              # Rust core library (DO NOT MODIFY)
```

## Critical Patterns

### IPC Layer

All backend communication goes through `src/services/tauri/`. Never call `invoke()` directly from components. The service layer adds breadcrumb tracking.

```typescript
// CORRECT: Use service layer
import { projectCommands } from '@/services/tauri'
const projects = await projectCommands.list()

// WRONG: Direct invoke
import { invoke } from '@tauri-apps/api/core'
const projects = await invoke('list_projects')
```

### Store Pattern

Zustand stores call IPC commands and hold frontend state:

```typescript
const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  load: async () => {
    const projects = await projectCommands.list()
    set({ projects })
  },
}))
```

### Event-Driven Updates

The backend emits Tauri events for real-time updates. Subscribe at app root, dispatch to stores:

| Event | Store Consumer |
|-|-|
| `request-logged` | feedStore |
| `server-status-changed` | serverStore |
| `flow-step-progress` | flowStore |
| `tunnel-status-changed` | tunnelStore |
| `recording-capture` | recordingStore |
| `endpoint-reloaded` | endpointStore |

### Feature-Sliced Architecture

Each feature is self-contained under `src/features/`. Features own their components, hooks, and logic. Shared state lives in `src/shared/stores/`. Cross-feature communication goes through stores (never direct imports between features).

## Data Model Summary

Read the full types in `src/shared/types/`. Key concepts:

- **Project**: Has a port, settings, and contains endpoints/environments/flows
- **Endpoint**: Three types (Mock, Proxy, Webhook), each with different config shapes
- **Mock responses**: 4 modes (static, sequential, random, conditional) with variations
- **Proxy**: Live (forward to real API) or Mock (replay recordings) mode
- **Environment**: Key-value variables with `{{env.VAR}}` substitution, global or project-scoped
- **Flow**: DAG of trigger/response/branch/action nodes

## Licensing

Freemium model. Free tier has quantity limits (3 projects, 10 endpoints, 500 requests). Pro unlocks unlimited + flows, environments, contracts, tunnels, multiple windows.

Feature gating: `licenseStore.canUse(feature)` checks tier before rendering pro-only features.

## Design Documents

Read these in order before implementing:

1. `design-specification.md` -- Complete UI/UX spec (what to build)
2. `implementation-plan.md` -- Phase-by-phase plan (how to build it)
