# API Dev Studio

Tauri 2.10 desktop app for local API mocking, proxying, and webhook capture. Rust backend is built. This project rebuilds the React frontend from scratch using shadcn/ui.

## ExecPlans

When writing complex features or significant refactors, use an ExecPlan (as described in .claude/PLANS.md) from design to implementation.

## Commands

```bash
pnpm install          # Install dependencies
pnpm dev              # Vite dev server (frontend only)
pnpm tauri dev        # Full Tauri dev (frontend + backend)
pnpm build            # Vite production build
pnpm tauri build      # Full production build
pnpm test             # Run Vitest
pnpm dlx shadcn@latest add <component>  # Add shadcn component
```

## Architecture

```
React 19 + shadcn/ui  -->  Tauri IPC (~70 commands)  -->  Rust backend (BUILT)
```

**Key paths:**

| Path | Purpose |
|-|-|
| `src/app/` | App shell, providers, initialization |
| `src/features/` | One folder per feature (self-contained) |
| `src/shared/components/ui/` | shadcn/ui components |
| `src/shared/stores/` | Zustand stores (one per domain) |
| `src/shared/types/` | TypeScript types matching Rust models (READ-ONLY) |
| `src/shared/hooks/` | Shared React hooks |
| `src/shared/lib/` | Utilities (cn(), etc.) |
| `src/services/tauri/` | IPC bridge layer (READ-ONLY) |
| `src-tauri/` | Rust backend (DO NOT MODIFY unless needed for events) |

## Tech Stack

shadcn/ui + Radix, Tailwind CSS 4, Zustand 5, react-resizable-panels, @xyflow/react, react-window, Vite 7, Vitest

## Critical Patterns

**IPC:** All backend calls go through `src/services/tauri/`. Never call `invoke()` directly. Use `projectCommands.list()` etc.

**Stores:** Zustand stores call IPC commands and hold frontend state. Cross-feature communication goes through stores, never direct imports between features.

**Events:** Backend emits Tauri events for real-time updates (`request-logged`, `server-status-changed`, `flow-step-progress`, `tunnel-status-changed`, `recording-capture`, `endpoint-reloaded`). Subscribe at app root, dispatch to stores.

## Data Model

Types live in `src/shared/types/`. Key concepts: Project (port, settings, endpoints/environments/flows), Endpoint (Mock/Proxy/Webhook), Mock responses (static/sequential/random/conditional), Proxy (Live/Mock mode), Environment (key-value with `{{env.VAR}}`), Flow (DAG of nodes).

## Licensing

Freemium. Free: 3 projects, 10 endpoints, 500 requests. Pro: unlimited + flows, environments, contracts, tunnels. Gate with `licenseStore.canUse(feature)`.

## Design Documents

1. `design-specification.md` -- Complete UI/UX spec
2. `implementation-plan.md` -- Phase-by-phase plan

## shadcn/studio MCP Server

When using shadcn/studio workflows (`/cui`, `/rui`, `/iui`, `/ftc`): follow each workflow step-by-step without deviation, explanation, or confirmation prompts. Complete the entire workflow automatically. For `/cui`: collect all blocks first, install last, then customize content.

## gstack

Use the `/browse` skill from gstack for all web browsing. Never use `mcp__claude-in-chrome__*` tools.

Available skills: `/plan-ceo-review`, `/plan-eng-review`, `/review`, `/ship`, `/browse`, `/qa`, `/setup-browser-cookies`, `/retro`.
