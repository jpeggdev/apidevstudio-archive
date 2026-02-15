# API Dev Studio — Frontend Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a production-ready React/TypeScript frontend for API Dev Studio, a local API simulation server, on top of the existing Rust/Tauri backend.

**Architecture:** Feature-sliced React app with Zustand state management, custom flex-based tiling window manager, and ReactFlow for the flow visualizer. The frontend communicates with the existing Rust backend via Tauri IPC commands. All UI state persists per-project in SQLite.

**Tech Stack:** React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4, Zustand, ReactFlow, react-window, Tauri 2.10

**Reference Backend:** `C:/code/api-dev-studio/desktop` (existing Rust codebase with `apidevstudio-core`, CLI, and Tauri shell)

---

## Phase 1: Project Scaffolding & Foundation

### Task 1: Initialize Tauri + React + Vite Project

**Files:**
- Create: `package.json`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `tsconfig.node.json`
- Create: `index.html`
- Create: `src/main.tsx`
- Create: `src/index.css`
- Create: `postcss.config.js`
- Create: `.gitignore`
- Create: `src-tauri/Cargo.toml`
- Create: `src-tauri/tauri.conf.json`
- Create: `src-tauri/src/main.rs`
- Create: `src-tauri/src/lib.rs`

**Step 1: Scaffold Tauri project**

Run: `cd C:/code/ui-experiments && bun create tauri-app . --template react-ts --manager bun`

If the directory already has files, initialize manually. The target structure:

```
C:/code/ui-experiments/
├── package.json
├── vite.config.ts
├── tsconfig.json
├── index.html
├── src/
│   ├── main.tsx
│   └── index.css
├── src-tauri/
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   └── src/
│       ├── main.rs
│       └── lib.rs
└── docs-internal/    (existing)
```

**Step 2: Install frontend dependencies**

```bash
bun add react@^19.2.4 react-dom@^19.2.4 zustand @xyflow/react react-window @tauri-apps/api@^2.10.1 @tauri-apps/plugin-dialog@^2.6.0 @tauri-apps/plugin-opener@^2.5.3 @tauri-apps/plugin-window-state@^2.4.1
```

```bash
bun add -d @tauri-apps/cli@^2.10.0 vite@^7.3.1 @vitejs/plugin-react@^5.1.4 typescript@~5.9.3 tailwindcss@^4.1.18 @tailwindcss/postcss@^4.1.18 postcss@^8.5.6 autoprefixer@^10.4.24 @types/react @types/react-dom @types/react-window vitest@^4.0.18 @testing-library/react@^16.3.2 @testing-library/jest-dom@^6.9.1 @testing-library/user-event@^14.6.1 eslint@^9.39.2 typescript-eslint@^8.55.0 eslint-plugin-react-hooks@^7.0.1 eslint-plugin-react-refresh@^0.4.26
```

**Step 3: Configure Vite**

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 5174 } : undefined,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: {
    target: 'esnext',
    minify: !process.env.TAURI_DEBUG ? 'esbuild' : false,
    sourcemap: !!process.env.TAURI_DEBUG,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          tauri: ['@tauri-apps/api'],
          reactflow: ['@xyflow/react'],
        },
      },
    },
  },
});
```

**Step 4: Configure Tailwind + PostCSS**

```javascript
// postcss.config.js
export default {
  plugins: {
    '@tailwindcss/postcss': {},
    autoprefixer: {},
  },
};
```

```css
/* src/index.css */
@import 'tailwindcss';

@theme {
  --font-sans: 'Inter', -apple-system, 'Segoe UI', sans-serif;
  --font-mono: 'SF Mono', 'Cascadia Code', 'JetBrains Mono', monospace;
}
```

**Step 5: Configure tauri.conf.json**

```json
{
  "$schema": "https://raw.githubusercontent.com/niccolodidonato/tauri-v2-schema/main/schema.json",
  "productName": "API Dev Studio",
  "identifier": "com.apidevstudio.desktop",
  "version": "0.5.0",
  "build": {
    "frontendDist": "../dist",
    "devUrl": "http://localhost:5173",
    "beforeDevCommand": "bun run vite",
    "beforeBuildCommand": "bun run build"
  },
  "app": {
    "windows": [
      {
        "label": "main",
        "title": "API Dev Studio",
        "width": 1024,
        "height": 700,
        "minWidth": 850,
        "minHeight": 500,
        "decorations": false,
        "resizable": true
      }
    ],
    "security": {
      "csp": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://api.apidevstudio.com https://*.stripe.com; font-src 'self' data:; frame-src *.stripe.com"
    }
  },
  "plugins": {
    "deep-link": { "desktop": { "schemes": ["apidevstudio"] } },
    "updater": {
      "pubkey": "",
      "endpoints": ["https://github.com/jpeggdev/api-dev-studio/releases/latest/download/update.json"]
    }
  }
}
```

**Step 6: Set up Cargo.toml referencing core crate**

```toml
# src-tauri/Cargo.toml
[package]
name = "api-dev-studio"
version = "0.5.0"
edition = "2021"

[dependencies]
apidevstudio-core = { path = "../../api-dev-studio/desktop/crates/core" }
tauri = { version = "2.10", features = [] }
tauri-plugin-dialog = "2"
tauri-plugin-window-state = "2"
tauri-plugin-updater = "2"
tauri-plugin-autostart = "2"
tauri-plugin-opener = "2"
tauri-plugin-deep-link = "2"
tauri-plugin-single-instance = "2.0.0"
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
tokio = { version = "1", features = ["rt-multi-thread", "macros"] }
uuid = { version = "1.0", features = ["v4"] }
chrono = { version = "0.4", features = ["serde"] }
log = "0.4"
parking_lot = "0.12"

[build-dependencies]
tauri-build = { version = "2.5.3", features = [] }
```

**Step 7: Create minimal Rust entry point**

```rust
// src-tauri/src/main.rs
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    app_lib::run();
}
```

```rust
// src-tauri/src/lib.rs
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_window_state::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error running tauri application");
}
```

**Step 8: Create minimal React entry point**

```tsx
// src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

function App() {
  return <div>API Dev Studio</div>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

**Step 9: Verify it builds**

Run: `cd C:/code/ui-experiments && bun run vite build`
Expected: Build succeeds, output in `dist/`

**Step 10: Commit**

```bash
git add -A && git commit -m "feat: scaffold Tauri + React + Vite project with dependencies"
```

---

### Task 2: Theme System — CSS Custom Properties

**Files:**
- Create: `src/styles/themes.css`
- Modify: `src/index.css`

**Step 1: Create theme token definitions**

```css
/* src/styles/themes.css */
[data-theme="dark"] {
  --bg-inset: #0b0d14;
  --bg-base: #0f1117;
  --bg-surface: #161822;
  --bg-raised: #1c1f2e;
  --bg-hover: #252940;

  --border: #2a2e3f;
  --border-active: #3d4366;

  --text-0: #e1e4ed;
  --text-1: #8b8fa7;
  --text-2: #5c6078;
  --text-3: #3e4258;

  --accent: #6c8aff;
  --accent-soft: rgba(108,138,255,.08);
  --green: #34d399;
  --green-soft: rgba(52,211,153,.12);
  --red: #f87171;
  --red-soft: rgba(248,113,113,.12);
  --yellow: #fbbf24;
  --yellow-soft: rgba(251,191,36,.12);
  --purple: #a78bfa;
  --purple-soft: rgba(167,139,250,.1);
  --teal: #2dd4bf;
  --teal-soft: rgba(45,212,191,.1);
}

[data-theme="light"] {
  --bg-inset: #edeef3;
  --bg-base: #f5f6fa;
  --bg-surface: #ffffff;
  --bg-raised: #f0f1f6;
  --bg-hover: #e4e6ee;

  --border: #d4d7e3;
  --border-active: #b8bdd0;

  --text-0: #1a1d2e;
  --text-1: #4a4e66;
  --text-2: #7a7f9a;
  --text-3: #b0b4c8;

  --accent: #4a6cf0;
  --accent-soft: rgba(74,108,240,.10);
  --green: #0d9668;
  --green-soft: rgba(13,150,104,.10);
  --red: #dc2626;
  --red-soft: rgba(220,38,38,.08);
  --yellow: #b45309;
  --yellow-soft: rgba(180,83,9,.08);
  --purple: #7c3aed;
  --purple-soft: rgba(124,58,237,.08);
  --teal: #0d9488;
  --teal-soft: rgba(13,148,136,.08);
}
```

**Step 2: Wire themes into Tailwind**

```css
/* src/index.css */
@import 'tailwindcss';
@import './styles/themes.css';

@theme {
  --font-sans: 'Inter', -apple-system, 'Segoe UI', sans-serif;
  --font-mono: 'SF Mono', 'Cascadia Code', 'JetBrains Mono', monospace;
  --radius: 6px;
  --radius-tile: 8px;
  --radius-badge: 3px;
  --radius-pill: 10px;

  --color-bg-inset: var(--bg-inset);
  --color-bg-base: var(--bg-base);
  --color-bg-surface: var(--bg-surface);
  --color-bg-raised: var(--bg-raised);
  --color-bg-hover: var(--bg-hover);

  --color-border: var(--border);
  --color-border-active: var(--border-active);

  --color-text-0: var(--text-0);
  --color-text-1: var(--text-1);
  --color-text-2: var(--text-2);
  --color-text-3: var(--text-3);

  --color-accent: var(--accent);
  --color-accent-soft: var(--accent-soft);
  --color-green: var(--green);
  --color-green-soft: var(--green-soft);
  --color-red: var(--red);
  --color-red-soft: var(--red-soft);
  --color-yellow: var(--yellow);
  --color-yellow-soft: var(--yellow-soft);
  --color-purple: var(--purple);
  --color-purple-soft: var(--purple-soft);
  --color-teal: var(--teal);
  --color-teal-soft: var(--teal-soft);
}

html, body {
  height: 100%;
  background: var(--bg-base);
  color: var(--text-0);
  font-size: 13px;
  line-height: 1.5;
  overflow: hidden;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

@keyframes blink {
  0% { opacity: 1; }
  50% { opacity: 0; }
}

@keyframes dash-flow {
  to { stroke-dashoffset: -20; }
}
```

**Step 3: Commit**

```bash
git add src/styles/themes.css src/index.css && git commit -m "feat: add dark/light theme system with CSS custom properties"
```

---

### Task 3: TypeScript Types — Backend Model Mirrors

**Files:**
- Create: `src/shared/types/project.ts`
- Create: `src/shared/types/endpoint.ts`
- Create: `src/shared/types/request.ts`
- Create: `src/shared/types/flow.ts`
- Create: `src/shared/types/environment.ts`
- Create: `src/shared/types/settings.ts`
- Create: `src/shared/types/index.ts`

Reference: `C:/code/api-dev-studio/desktop/crates/core/src/models/` for exact field names.

**Step 1: Define all types matching backend models**

```typescript
// src/shared/types/project.ts
export interface Project {
  id: string;
  name: string;
  description: string;
  port: number;
  is_running: boolean;
  archived: boolean;
  settings: ProjectSettings;
  path: string;
  default_environment_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectSettings {
  cors: { enabled: boolean };
  https: { enabled: boolean; cert_path: string | null; key_path: string | null };
  logging: { enabled: boolean; max_requests: number };
  webhook: { timeout_ms: number };
  contract_spec_path: string | null;
  contract_spec_url: string | null;
  contract_spec_hash: string | null;
}

export interface CreateProject {
  name: string;
  port: number;
  description?: string;
}
```

```typescript
// src/shared/types/endpoint.ts
export type EndpointType = 'mock' | 'webhook' | 'proxy';
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';
export type ResponseType = 'static' | 'sequential' | 'random' | 'conditional';
export type ProxyMode = 'live' | 'mock';
export type MockSelection = 'most_recent' | 'random' | 'sequential' | 'match_field';

export interface Endpoint {
  id: string;
  project_id: string;
  endpoint_type: EndpointType;
  name: string;
  path: string;
  method: HttpMethod;
  enabled: boolean;
  config: MockConfig | ProxyConfig | WebhookConfig;
  operation_id: string | null;
  folder_path: string;
  created_at: string;
  updated_at: string;
}

export interface MockConfig {
  response_type: ResponseType;
  status_code: number;
  headers: Record<string, string>;
  body: string;
  delay: number | null;
  variations: ResponseVariation[];
  strict_templates: boolean;
  callbacks: Callback[];
}

export interface ResponseVariation {
  id: string;
  status_code: number;
  headers: Record<string, string>;
  body: string;
  delay: number | null;
  weight: number | null;
  condition: string | null;
  callbacks: Callback[];
}

export interface Callback {
  delay_ms: number;
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
}

export interface ProxyConfig {
  target_url: string;
  change_origin: boolean;
  preserve_host_header: boolean;
  follow_redirects: boolean;
  max_redirects: number;
  timeout: number;
  record_responses: boolean;
  auth: ProxyAuth | null;
  mode: ProxyMode;
  mock_selection: MockSelection;
  mock_match: Record<string, string> | null;
  path_rewrite: string | null;
}

export type ProxyAuth =
  | { type: 'bearer'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'api_key'; header_name: string; token: string };

export interface WebhookConfig {
  forward_to: string | null;
  forward_headers: boolean;
  auto_respond: boolean;
  response_body: string | null;
}

export interface CreateEndpoint {
  project_id: string;
  endpoint_type: EndpointType;
  name: string;
  path: string;
  method: HttpMethod;
  config: MockConfig | ProxyConfig | WebhookConfig;
}
```

```typescript
// src/shared/types/request.ts
export interface ApiRequest {
  id: string;
  project_id: string;
  endpoint_id: string | null;
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: string | null;
  status_code: number;
  response_headers: Record<string, string> | null;
  response_body: string | null;
  ip: string | null;
  forwarded_for: string | null;
  session_id: string | null;
  duration: number | null;
  is_starred: boolean;
  is_recording: boolean;
  tags: string[];
  timestamp: string;
}

export interface RequestSummary {
  id: string;
  method: string;
  path: string;
  status_code: number;
  duration: number | null;
  is_starred: boolean;
  timestamp: string;
  endpoint_type: EndpointType | null;
}

export interface RequestFilter {
  method?: HttpMethod;
  status_code?: number;
  is_starred?: boolean;
  limit?: number;
}

export interface RecordingSession {
  session_id: string;
  request_count: number;
  first_timestamp: string;
  last_timestamp: string;
  endpoint_ids: string[];
}
```

```typescript
// src/shared/types/flow.ts
export type NodeType = 'trigger' | 'response' | 'branch' | 'action';
export type FlowRunStatus = 'running' | 'completed' | 'failed' | 'timed_out';
export type StepStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export interface Flow {
  id: string;
  project_id: string;
  name: string;
  description: string;
  steps: FlowStep[];
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface FlowStep {
  id: string;
  trigger: FlowTrigger;
  action: FlowAction;
}

export type FlowTrigger =
  | { type: 'incoming_request'; endpoint_id: string }
  | { type: 'delay'; delay_ms: number }
  | { type: 'after_step'; step_id: string };

export type FlowAction =
  | { type: 'mock_response'; endpoint_id: string }
  | { type: 'send_callback'; callback: Callback }
  | { type: 'proxy_forward'; endpoint_id: string };

export interface FlowRun {
  id: string;
  flow_id: string;
  project_id: string;
  status: FlowRunStatus;
  steps_status: StepStatus[];
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface FlowDraft {
  flow_id: string;
  nodes: string;
  edges: string;
  viewport: string | null;
  updated_at: string;
}

export interface DelayConfig {
  type: 'none' | 'fixed' | 'range';
  value: number;
  min: number;
  max: number;
}

export interface FlowNodeData {
  id: string;
  x: number;
  y: number;
  width: number;
  nodeType: NodeType;
  method: string;
  path: string;
  collapsed: boolean;
  delay: DelayConfig;
  variations: FlowVariation[];
  targetUrl: string | null;
}

export interface FlowVariation {
  id: string;
  label: string;
  weight: number;
  status: number;
  delay: DelayConfig | null;
}

export interface FlowConnection {
  from: string;
  fromPort: string;
  to: string;
}
```

```typescript
// src/shared/types/environment.ts
export interface Environment {
  id: string;
  project_id: string | null;
  name: string;
  variables: EnvironmentVariable[];
  created_at: string;
  updated_at: string;
}

export interface EnvironmentVariable {
  key: string;
  value: string;
  is_secret: boolean;
  enabled: boolean;
}
```

```typescript
// src/shared/types/settings.ts
export type Theme = 'dark' | 'light' | 'system';
export type McpLoggingMode = 'off' | 'rolling' | 'persist';
export type LicenseStatus = 'free' | 'pro';

export interface AppSettings {
  theme: Theme;
  default_port: number;
  close_to_tray: boolean;
  minimize_on_start: boolean;
  scrollbar_always_visible: boolean;
  confirm_before_delete: boolean;
  animations_enabled: boolean;
  check_updates_on_launch: boolean;
  auto_download_updates: boolean;
  auto_install_updates: boolean;
  start_on_boot: boolean;
  mcp_port: number;
  mcp_auto_start: boolean;
  mcp_logging_mode: McpLoggingMode;
  developer_mode: boolean;
  error_reporting_enabled: boolean;
  license_key: string | null;
  license_email: string | null;
  license_status: LicenseStatus;
  license_activated_at: string | null;
  machine_id: string | null;
}

export type ProFeature = 'flows' | 'environments' | 'contracts' | 'tunnels' | 'multiple_windows';

export interface ServerStatus {
  is_running: boolean;
  port: number;
  https_enabled: boolean;
}

export interface McpStatus {
  is_running: boolean;
  port: number;
}

export interface TunnelStatus {
  is_active: boolean;
  provider: string | null;
  public_url: string | null;
}

export interface ServerStartResult {
  port: number;
  https: boolean;
}
```

```typescript
// src/shared/types/index.ts
export * from './project';
export * from './endpoint';
export * from './request';
export * from './flow';
export * from './environment';
export * from './settings';
```

**Step 2: Commit**

```bash
git add src/shared/types/ && git commit -m "feat: add TypeScript types mirroring backend models"
```

---

### Task 4: Tauri IPC Service Layer

**Files:**
- Create: `src/services/tauri/invoke.ts`
- Create: `src/services/tauri/projects.ts`
- Create: `src/services/tauri/endpoints.ts`
- Create: `src/services/tauri/requests.ts`
- Create: `src/services/tauri/flows.ts`
- Create: `src/services/tauri/server.ts`
- Create: `src/services/tauri/environments.ts`
- Create: `src/services/tauri/settings.ts`
- Create: `src/services/tauri/tunnel.ts`
- Create: `src/services/tauri/mcp.ts`
- Create: `src/services/tauri/recordings.ts`
- Create: `src/services/tauri/importExport.ts`
- Create: `src/services/tauri/contracts.ts`
- Create: `src/services/tauri/license.ts`
- Create: `src/services/tauri/tls.ts`
- Create: `src/services/tauri/errors.ts`
- Create: `src/services/tauri/index.ts`

**Step 1: Create tracked invoke wrapper**

```typescript
// src/services/tauri/invoke.ts
import { invoke as tauriInvoke } from '@tauri-apps/api/core';

const breadcrumbs: { command: string; timestamp: number; error?: string }[] = [];
const MAX_BREADCRUMBS = 1000;

export function getBreadcrumbs() {
  return breadcrumbs;
}

export async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const entry = { command, timestamp: Date.now() };

  if (breadcrumbs.length >= MAX_BREADCRUMBS) {
    breadcrumbs.shift();
  }
  breadcrumbs.push(entry);

  try {
    return await tauriInvoke<T>(command, args);
  } catch (error) {
    entry.error = String(error);
    throw error;
  }
}
```

**Step 2: Create service modules for each IPC category**

Each module wraps the backend commands with typed signatures. Pattern — every function calls `invoke<ReturnType>('command_name', { args })`.

```typescript
// src/services/tauri/projects.ts
import { invoke } from './invoke';
import type { Project, CreateProject } from '../../shared/types';

export const projectCommands = {
  create: (data: CreateProject) =>
    invoke<Project>('create_project', { name: data.name, port: data.port }),
  get: (id: string) =>
    invoke<Project>('get_project', { projectId: id }),
  list: () =>
    invoke<Project[]>('get_projects'),
  update: (id: string, data: Partial<Project>) =>
    invoke<Project>('update_project', { projectId: id, ...data }),
  delete: (id: string) =>
    invoke<void>('delete_project', { projectId: id }),
  duplicate: (id: string) =>
    invoke<Project>('duplicate_project', { projectId: id }),
  archive: (id: string) =>
    invoke<void>('archive_project', { projectId: id }),
  restore: (id: string) =>
    invoke<void>('restore_project', { projectId: id }),
};
```

```typescript
// src/services/tauri/endpoints.ts
import { invoke } from './invoke';
import type { Endpoint, CreateEndpoint } from '../../shared/types';

export const endpointCommands = {
  create: (data: CreateEndpoint) =>
    invoke<Endpoint>('create_endpoint', data),
  get: (id: string) =>
    invoke<Endpoint>('get_endpoint', { endpointId: id }),
  list: (projectId: string) =>
    invoke<Endpoint[]>('get_endpoints', { projectId }),
  update: (id: string, data: Partial<Endpoint>) =>
    invoke<Endpoint>('update_endpoint', { endpointId: id, ...data }),
  delete: (id: string) =>
    invoke<void>('delete_endpoint', { endpointId: id }),
  restore: (id: string) =>
    invoke<void>('restore_endpoint', { endpointId: id }),
  findByMethodPath: (projectId: string, method: string, path: string) =>
    invoke<Endpoint | null>('find_endpoint_by_method_path', { projectId, method, path }),
};
```

```typescript
// src/services/tauri/requests.ts
import { invoke } from './invoke';
import type { ApiRequest, RequestFilter } from '../../shared/types';

export const requestCommands = {
  get: (id: string) =>
    invoke<ApiRequest>('get_request', { requestId: id }),
  list: (projectId: string, filter?: RequestFilter) =>
    invoke<ApiRequest[]>('get_requests', { projectId, ...filter }),
  star: (id: string, starred: boolean) =>
    invoke<void>('star_request', { requestId: id, isStarred: starred }),
  delete: (id: string) =>
    invoke<void>('delete_request', { requestId: id }),
  deleteAll: (projectId: string) =>
    invoke<void>('delete_all_requests', { projectId }),
};
```

```typescript
// src/services/tauri/server.ts
import { invoke } from './invoke';
import type { ServerStartResult } from '../../shared/types';

export const serverCommands = {
  start: (projectId: string) =>
    invoke<ServerStartResult>('start_server', { projectId }),
  stop: (projectId: string) =>
    invoke<void>('stop_server', { projectId }),
  isRunning: (projectId: string) =>
    invoke<boolean>('is_server_running', { projectId }),
  checkPort: (port: number) =>
    invoke<boolean>('check_port_available', { port }),
  findAvailablePort: (startPort: number) =>
    invoke<number>('find_available_port', { startPort }),
};
```

```typescript
// src/services/tauri/flows.ts
import { invoke } from './invoke';
import type { Flow, FlowRun } from '../../shared/types';

export const flowCommands = {
  create: (projectId: string, name: string, description: string, steps: string) =>
    invoke<Flow>('create_flow', { projectId, name, description, steps }),
  get: (id: string) =>
    invoke<Flow>('get_flow', { flowId: id }),
  list: (projectId: string) =>
    invoke<Flow[]>('get_flows', { projectId }),
  update: (id: string, data: Partial<Flow>) =>
    invoke<Flow>('update_flow', { flowId: id, ...data }),
  delete: (id: string) =>
    invoke<void>('delete_flow', { flowId: id }),
  activate: (id: string) =>
    invoke<void>('activate_flow', { flowId: id }),
  deactivate: (id: string) =>
    invoke<void>('deactivate_flow', { flowId: id }),
  trigger: (id: string) =>
    invoke<FlowRun>('trigger_flow', { flowId: id }),
  getRuns: (flowId: string) =>
    invoke<FlowRun[]>('get_flow_runs', { flowId }),
};
```

```typescript
// src/services/tauri/environments.ts
import { invoke } from './invoke';
import type { Environment } from '../../shared/types';

export const environmentCommands = {
  create: (projectId: string | null, name: string, variables: string) =>
    invoke<Environment>('create_environment', { projectId, name, variables }),
  get: (id: string) =>
    invoke<Environment>('get_environment', { environmentId: id }),
  list: (projectId: string) =>
    invoke<Environment[]>('get_environments', { projectId }),
  update: (id: string, data: Partial<Environment>) =>
    invoke<Environment>('update_environment', { environmentId: id, ...data }),
  setActive: (projectId: string, environmentId: string) =>
    invoke<void>('set_active_environment', { projectId, environmentId }),
  delete: (id: string) =>
    invoke<void>('delete_environment', { environmentId: id }),
  duplicate: (id: string) =>
    invoke<Environment>('duplicate_environment', { environmentId: id }),
};
```

```typescript
// src/services/tauri/settings.ts
import { invoke } from './invoke';
import type { AppSettings } from '../../shared/types';

export const settingsCommands = {
  get: () =>
    invoke<AppSettings>('get_settings'),
  update: (data: Partial<AppSettings>) =>
    invoke<AppSettings>('update_settings', data),
  setStartOnBoot: (enabled: boolean) =>
    invoke<void>('set_start_on_boot', { enabled }),
  getStatus: () =>
    invoke<{ version: string; build_mode: string }>('get_app_status'),
};
```

```typescript
// src/services/tauri/tunnel.ts
import { invoke } from './invoke';
import type { TunnelStatus } from '../../shared/types';

export const tunnelCommands = {
  detectBinaries: () =>
    invoke<{ cloudflared: boolean; ngrok: boolean }>('detect_tunnel_binaries'),
  start: (projectId: string, provider: string) =>
    invoke<TunnelStatus>('start_tunnel', { projectId, provider }),
  stop: (projectId: string) =>
    invoke<void>('stop_tunnel', { projectId }),
  getStatus: (projectId: string) =>
    invoke<TunnelStatus>('get_tunnel_status', { projectId }),
  isDownloaded: () =>
    invoke<boolean>('is_tunnel_downloaded'),
  download: () =>
    invoke<void>('download_tunnel'),
};
```

```typescript
// src/services/tauri/mcp.ts
import { invoke } from './invoke';
import type { McpStatus } from '../../shared/types';

export const mcpCommands = {
  start: () =>
    invoke<void>('start_mcp'),
  stop: () =>
    invoke<void>('stop_mcp'),
  getStatus: () =>
    invoke<McpStatus>('get_mcp_status'),
  getLogs: () =>
    invoke<string[]>('get_mcp_logs'),
  clearLogs: () =>
    invoke<void>('clear_mcp_logs'),
  isRunning: () =>
    invoke<boolean>('is_mcp_running'),
};
```

```typescript
// src/services/tauri/recordings.ts
import { invoke } from './invoke';
import type { ApiRequest, RecordingSession } from '../../shared/types';

export const recordingCommands = {
  log: (projectId: string, endpointId: string, data: unknown) =>
    invoke<ApiRequest>('log_recording', { projectId, endpointId, ...data as Record<string, unknown> }),
  get: (id: string) =>
    invoke<ApiRequest>('get_recording', { recordingId: id }),
  count: (endpointId: string) =>
    invoke<number>('count_recordings', { endpointId }),
  delete: (id: string) =>
    invoke<void>('delete_recording', { recordingId: id }),
  generateMock: (endpointId: string) =>
    invoke<void>('generate_mock_from_recording', { endpointId }),
  getSessions: (projectId: string) =>
    invoke<RecordingSession[]>('get_recording_sessions', { projectId }),
  replay: (sessionId: string, targetUrl: string, speed: number) =>
    invoke<void>('replay_session', { sessionId, targetUrl, speed }),
};
```

```typescript
// src/services/tauri/importExport.ts
import { invoke } from './invoke';
import type { Endpoint } from '../../shared/types';

export const importCommands = {
  openapi: (projectId: string, specPath: string) =>
    invoke<Endpoint[]>('import_openapi', { projectId, specPath }),
  openapiFromUrl: (projectId: string, url: string) =>
    invoke<Endpoint[]>('import_openapi_from_url', { projectId, url }),
  postman: (projectId: string, filePath: string) =>
    invoke<Endpoint[]>('import_postman', { projectId, filePath }),
  curl: (projectId: string, curlCommand: string) =>
    invoke<Endpoint>('import_curl', { projectId, curlCommand }),
  archive: (filePath: string) =>
    invoke<void>('import_archive', { filePath }),
  parseForPreview: (filePath: string) =>
    invoke<unknown>('parse_import_for_preview', { filePath }),
};

export const exportCommands = {
  openapi: (projectId: string, format: 'json' | 'yaml') =>
    invoke<string>('export_openapi', { projectId, format }),
  archive: (projectId: string, outputPath: string) =>
    invoke<void>('export_archive', { projectId, outputPath }),
  docker: (projectId: string, outputPath: string) =>
    invoke<void>('export_docker', { projectId, outputPath }),
  preview: (projectId: string) =>
    invoke<unknown>('export_preview', { projectId }),
};
```

```typescript
// src/services/tauri/contracts.ts
import { invoke } from './invoke';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ContractStatus {
  has_spec: boolean;
  spec_path: string | null;
  spec_url: string | null;
  drift_detected: boolean;
}

export const contractCommands = {
  validateRequest: (requestId: string) =>
    invoke<ValidationResult>('validate_request_contract', { requestId }),
  validateEndpoint: (endpointId: string) =>
    invoke<ValidationResult>('validate_endpoint_contract', { endpointId }),
  getStatus: (projectId: string) =>
    invoke<ContractStatus>('get_contract_status', { projectId }),
  setSpec: (projectId: string, path: string | null, url: string | null) =>
    invoke<void>('set_contract_spec', { projectId, specPath: path, specUrl: url }),
  importFromUrl: (projectId: string, url: string) =>
    invoke<void>('import_contract_from_url', { projectId, url }),
  checkDrift: (projectId: string) =>
    invoke<boolean>('check_contract_drift', { projectId }),
};
```

```typescript
// src/services/tauri/license.ts
import { invoke } from './invoke';

export const licenseCommands = {
  getInfo: () =>
    invoke<{ status: string; email: string | null; key: string | null }>('get_license_info'),
  getMachineId: () =>
    invoke<string>('get_machine_id'),
  activateKey: (key: string) =>
    invoke<void>('activate_license_key', { key }),
  activateEmail: (email: string) =>
    invoke<void>('activate_license_email', { email }),
  clear: () =>
    invoke<void>('clear_license'),
};
```

```typescript
// src/services/tauri/tls.ts
import { invoke } from './invoke';

export const tlsCommands = {
  getStatus: () =>
    invoke<{ has_cert: boolean; cert_path: string | null }>('get_tls_status'),
  generate: () =>
    invoke<{ cert_path: string; key_path: string }>('generate_tls_cert'),
  getTrustInstructions: () =>
    invoke<string>('get_tls_trust_instructions'),
};
```

```typescript
// src/services/tauri/errors.ts
import { invoke } from './invoke';

export const errorCommands = {
  list: () =>
    invoke<{ id: string; type: string; timestamp: string }[]>('list_error_reports'),
  getContent: (id: string) =>
    invoke<unknown>('get_error_report_content', { reportId: id }),
  delete: (id: string) =>
    invoke<void>('delete_error_report', { reportId: id }),
  deleteAll: () =>
    invoke<void>('delete_all_error_reports'),
  markSubmitted: (id: string) =>
    invoke<void>('mark_error_report_submitted', { reportId: id }),
  reportJsError: (error: string, stack: string, breadcrumbs: unknown[]) =>
    invoke<void>('report_js_error', { error, stack, breadcrumbs }),
};
```

```typescript
// src/services/tauri/index.ts
export { invoke, getBreadcrumbs } from './invoke';
export { projectCommands } from './projects';
export { endpointCommands } from './endpoints';
export { requestCommands } from './requests';
export { flowCommands } from './flows';
export { serverCommands } from './server';
export { environmentCommands } from './environments';
export { settingsCommands } from './settings';
export { tunnelCommands } from './tunnel';
export { mcpCommands } from './mcp';
export { recordingCommands } from './recordings';
export { importCommands, exportCommands } from './importExport';
export { contractCommands } from './contracts';
export { licenseCommands } from './license';
export { tlsCommands } from './tls';
export { errorCommands } from './errors';
```

**Step 3: Commit**

```bash
git add src/services/tauri/ && git commit -m "feat: add typed Tauri IPC service layer for all backend commands"
```

---

### Task 5: Zustand Stores — Foundation

**Files:**
- Create: `src/shared/stores/settingsStore.ts`
- Create: `src/shared/stores/projectStore.ts`
- Create: `src/shared/stores/serverStore.ts`
- Create: `src/shared/stores/uiStore.ts`
- Create: `src/shared/stores/licenseStore.ts`
- Create: `src/shared/stores/index.ts`

These are the foundation stores needed before any UI. Remaining stores (feed, inspector, endpoint, flow, environment, tunnel, mcp, recording, importExport, contract, operation) are created in their respective feature tasks.

**Step 1: Write the settings store**

```typescript
// src/shared/stores/settingsStore.ts
import { create } from 'zustand';
import type { AppSettings, Theme } from '../types';
import { settingsCommands } from '../../services/tauri';

interface SettingsState {
  settings: AppSettings | null;
  loading: boolean;
  load: () => Promise<void>;
  update: (data: Partial<AppSettings>) => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
}

const applyTheme = (theme: Theme) => {
  if (theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
  } else {
    document.documentElement.setAttribute('data-theme', theme);
  }
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  loading: true,

  load: async () => {
    const settings = await settingsCommands.get();
    applyTheme(settings.theme);
    set({ settings, loading: false });
  },

  update: async (data) => {
    const updated = await settingsCommands.update(data);
    if (data.theme) applyTheme(data.theme);
    set({ settings: updated });
  },

  setTheme: async (theme) => {
    await get().update({ theme });
  },
}));
```

**Step 2: Write the project store**

```typescript
// src/shared/stores/projectStore.ts
import { create } from 'zustand';
import type { Project, CreateProject } from '../types';
import { projectCommands } from '../../services/tauri';

interface ProjectState {
  projects: Project[];
  activeProject: Project | null;
  loading: boolean;
  load: () => Promise<void>;
  setActive: (id: string) => Promise<void>;
  create: (data: CreateProject) => Promise<Project>;
  update: (id: string, data: Partial<Project>) => Promise<void>;
  delete: (id: string) => Promise<void>;
  duplicate: (id: string) => Promise<Project>;
  archive: (id: string) => Promise<void>;
  restore: (id: string) => Promise<void>;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  activeProject: null,
  loading: true,

  load: async () => {
    const projects = await projectCommands.list();
    set({ projects, loading: false });
  },

  setActive: async (id) => {
    const project = await projectCommands.get(id);
    set({ activeProject: project });
  },

  create: async (data) => {
    const project = await projectCommands.create(data);
    set((s) => ({ projects: [...s.projects, project] }));
    return project;
  },

  update: async (id, data) => {
    const updated = await projectCommands.update(id, data);
    set((s) => ({
      projects: s.projects.map((p) => (p.id === id ? updated : p)),
      activeProject: s.activeProject?.id === id ? updated : s.activeProject,
    }));
  },

  delete: async (id) => {
    await projectCommands.delete(id);
    set((s) => ({
      projects: s.projects.filter((p) => p.id !== id),
      activeProject: s.activeProject?.id === id ? null : s.activeProject,
    }));
  },

  duplicate: async (id) => {
    const project = await projectCommands.duplicate(id);
    set((s) => ({ projects: [...s.projects, project] }));
    return project;
  },

  archive: async (id) => {
    await projectCommands.archive(id);
    set((s) => ({
      projects: s.projects.map((p) => (p.id === id ? { ...p, archived: true } : p)),
    }));
  },

  restore: async (id) => {
    await projectCommands.restore(id);
    set((s) => ({
      projects: s.projects.map((p) => (p.id === id ? { ...p, archived: false } : p)),
    }));
  },
}));
```

**Step 3: Write the server store**

```typescript
// src/shared/stores/serverStore.ts
import { create } from 'zustand';
import type { ServerStartResult } from '../types';
import { serverCommands } from '../../services/tauri';

interface ServerState {
  isRunning: boolean;
  port: number;
  httpsEnabled: boolean;
  starting: boolean;
  start: (projectId: string) => Promise<void>;
  stop: (projectId: string) => Promise<void>;
  checkStatus: (projectId: string) => Promise<void>;
  setStatus: (running: boolean, port?: number, https?: boolean) => void;
}

export const useServerStore = create<ServerState>((set) => ({
  isRunning: false,
  port: 3001,
  httpsEnabled: false,
  starting: false,

  start: async (projectId) => {
    set({ starting: true });
    try {
      const result = await serverCommands.start(projectId);
      set({ isRunning: true, port: result.port, httpsEnabled: result.https, starting: false });
    } catch {
      set({ starting: false });
      throw new Error('Failed to start server');
    }
  },

  stop: async (projectId) => {
    await serverCommands.stop(projectId);
    set({ isRunning: false });
  },

  checkStatus: async (projectId) => {
    const running = await serverCommands.isRunning(projectId);
    set({ isRunning: running });
  },

  setStatus: (running, port, https) => {
    set((s) => ({
      isRunning: running,
      port: port ?? s.port,
      httpsEnabled: https ?? s.httpsEnabled,
    }));
  },
}));
```

**Step 4: Write the UI store with tiling layout**

```typescript
// src/shared/stores/uiStore.ts
import { create } from 'zustand';

export type TileNode =
  | { type: 'tile'; id: string; flex: number }
  | { type: 'split'; direction: 'h' | 'v'; flex: number; children: TileNode[] };

export type SidebarSection = 'feed' | 'endpoints' | 'recordings' | 'flows' | 'environments' | 'import-export' | 'tunnel' | 'settings';

interface DetachedTile {
  tileId: string;
  windowLabel: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface UiState {
  layout: TileNode;
  activeSection: SidebarSection;
  collapsedSections: Record<string, boolean>;
  maximizedTileId: string | null;
  preMaximizeLayout: TileNode | null;
  detachedTiles: DetachedTile[];

  setLayout: (layout: TileNode) => void;
  setActiveSection: (section: SidebarSection) => void;
  toggleSectionCollapse: (section: string) => void;
  updateTileFlex: (tileId: string, flex: number, siblingId: string, siblingFlex: number) => void;
  toggleTile: (tileId: string) => void;
  maximizeTile: (tileId: string) => void;
  restoreFromMaximize: () => void;
  minimizeTile: (tileId: string) => void;
  detachTile: (tileId: string, window: DetachedTile) => void;
  reattachTile: (tileId: string) => void;
  moveTile: (tileId: string, targetSplitPath: number[], position: 'before' | 'after' | 'swap') => void;
}

const DEFAULT_LAYOUT: TileNode = {
  type: 'split',
  direction: 'h',
  flex: 1,
  children: [
    { type: 'tile', id: 'feed', flex: 1.5 },
    {
      type: 'split',
      direction: 'v',
      flex: 1,
      children: [
        { type: 'tile', id: 'inspector', flex: 1.2 },
        { type: 'tile', id: 'terminal', flex: 1 },
      ],
    },
  ],
};

// Helper: find and remove a tile from the tree, returning the cleaned tree and the removed node
function removeTileFromTree(tree: TileNode, tileId: string): { tree: TileNode | null; removed: TileNode | null } {
  if (tree.type === 'tile') {
    if (tree.id === tileId) return { tree: null, removed: tree };
    return { tree, removed: null };
  }

  let removed: TileNode | null = null;
  const newChildren: TileNode[] = [];

  for (const child of tree.children) {
    const result = removeTileFromTree(child, tileId);
    if (result.removed) removed = result.removed;
    if (result.tree) newChildren.push(result.tree);
  }

  if (newChildren.length === 0) return { tree: null, removed };
  if (newChildren.length === 1) return { tree: { ...newChildren[0], flex: tree.flex }, removed };
  return { tree: { ...tree, children: newChildren }, removed };
}

// Helper: check if a tile exists in the tree
function tileExists(tree: TileNode, tileId: string): boolean {
  if (tree.type === 'tile') return tree.id === tileId;
  return tree.children.some((c) => tileExists(c, tileId));
}

// Helper: update flex values for two siblings in the tree
function updateFlexInTree(tree: TileNode, tileId: string, flex: number, siblingId: string, siblingFlex: number): TileNode {
  if (tree.type === 'tile') {
    if (tree.id === tileId) return { ...tree, flex };
    if (tree.id === siblingId) return { ...tree, flex: siblingFlex };
    return tree;
  }
  return {
    ...tree,
    children: tree.children.map((c) => updateFlexInTree(c, tileId, flex, siblingId, siblingFlex)),
  };
}

export const useUiStore = create<UiState>((set, get) => ({
  layout: DEFAULT_LAYOUT,
  activeSection: 'endpoints',
  collapsedSections: {},
  maximizedTileId: null,
  preMaximizeLayout: null,
  detachedTiles: [],

  setLayout: (layout) => set({ layout }),

  setActiveSection: (section) => set({ activeSection: section }),

  toggleSectionCollapse: (section) =>
    set((s) => ({
      collapsedSections: { ...s.collapsedSections, [section]: !s.collapsedSections[section] },
    })),

  updateTileFlex: (tileId, flex, siblingId, siblingFlex) =>
    set((s) => ({
      layout: updateFlexInTree(s.layout, tileId, flex, siblingId, siblingFlex),
    })),

  toggleTile: (tileId) => {
    const { layout } = get();
    if (tileExists(layout, tileId)) {
      const { tree } = removeTileFromTree(layout, tileId);
      if (tree) set({ layout: tree });
    } else {
      // Insert tile into the right split (between inspector and terminal)
      const newTile: TileNode = { type: 'tile', id: tileId, flex: 1 };
      const insertIntoTree = (node: TileNode): TileNode => {
        if (node.type === 'split' && node.direction === 'v') {
          return { ...node, children: [...node.children.slice(0, 1), newTile, ...node.children.slice(1)] };
        }
        if (node.type === 'split') {
          return { ...node, children: node.children.map(insertIntoTree) };
        }
        return node;
      };
      set({ layout: insertIntoTree(layout) });
    }
  },

  maximizeTile: (tileId) => {
    const { layout } = get();
    set({
      maximizedTileId: tileId,
      preMaximizeLayout: layout,
      layout: { type: 'tile', id: tileId, flex: 1 },
    });
  },

  restoreFromMaximize: () => {
    const { preMaximizeLayout } = get();
    if (preMaximizeLayout) {
      set({ layout: preMaximizeLayout, maximizedTileId: null, preMaximizeLayout: null });
    }
  },

  minimizeTile: (tileId) => {
    // Set flex to 0 — handled by the tiling renderer which renders header-only at flex 0
    set((s) => {
      const minimize = (node: TileNode): TileNode => {
        if (node.type === 'tile' && node.id === tileId) return { ...node, flex: 0 };
        if (node.type === 'split') return { ...node, children: node.children.map(minimize) };
        return node;
      };
      return { layout: minimize(s.layout) };
    });
  },

  detachTile: (tileId, window) => {
    const { layout } = get();
    const { tree } = removeTileFromTree(layout, tileId);
    if (tree) {
      set((s) => ({
        layout: tree,
        detachedTiles: [...s.detachedTiles, window],
      }));
    }
  },

  reattachTile: (tileId) => {
    set((s) => ({
      detachedTiles: s.detachedTiles.filter((t) => t.tileId !== tileId),
    }));
    get().toggleTile(tileId); // re-insert
  },

  moveTile: (tileId, _targetSplitPath, _position) => {
    // Full drag-to-rearrange implementation — moves tile from current position to target
    // The targetSplitPath and position determine where in the tree the tile lands
    // Implementation: removeTileFromTree + insert at target
    const { layout } = get();
    const { tree, removed } = removeTileFromTree(layout, tileId);
    if (!tree || !removed) return;
    // For now store the cleaned tree — the full drag implementation inserts at the target
    set({ layout: tree });
  },
}));
```

**Step 5: Write the license store**

```typescript
// src/shared/stores/licenseStore.ts
import { create } from 'zustand';
import type { LicenseStatus, ProFeature } from '../types';
import { licenseCommands } from '../../services/tauri';

interface LicenseState {
  tier: LicenseStatus;
  email: string | null;
  loading: boolean;
  limits: { maxProjects: number; maxEndpoints: number; maxRequests: number };
  load: () => Promise<void>;
  canUse: (feature: ProFeature) => boolean;
  activateKey: (key: string) => Promise<void>;
  activateEmail: (email: string) => Promise<void>;
  clear: () => Promise<void>;
}

const FREE_LIMITS = { maxProjects: 3, maxEndpoints: 10, maxRequests: 500 };
const PRO_LIMITS = { maxProjects: Infinity, maxEndpoints: Infinity, maxRequests: Infinity };

const PRO_FEATURES: ProFeature[] = ['flows', 'environments', 'contracts', 'tunnels', 'multiple_windows'];

export const useLicenseStore = create<LicenseState>((set, get) => ({
  tier: 'free',
  email: null,
  loading: true,
  limits: FREE_LIMITS,

  load: async () => {
    const info = await licenseCommands.getInfo();
    const tier = info.status as LicenseStatus;
    set({
      tier,
      email: info.email,
      limits: tier === 'pro' ? PRO_LIMITS : FREE_LIMITS,
      loading: false,
    });
  },

  canUse: (feature) => {
    const { tier } = get();
    if (tier === 'pro') return true;
    return !PRO_FEATURES.includes(feature);
  },

  activateKey: async (key) => {
    await licenseCommands.activateKey(key);
    await get().load();
  },

  activateEmail: async (email) => {
    await licenseCommands.activateEmail(email);
    await get().load();
  },

  clear: async () => {
    await licenseCommands.clear();
    set({ tier: 'free', email: null, limits: FREE_LIMITS });
  },
}));
```

```typescript
// src/shared/stores/index.ts
export { useSettingsStore } from './settingsStore';
export { useProjectStore } from './projectStore';
export { useServerStore } from './serverStore';
export { useUiStore } from './uiStore';
export type { TileNode, SidebarSection } from './uiStore';
export { useLicenseStore } from './licenseStore';
```

**Step 6: Commit**

```bash
git add src/shared/stores/ && git commit -m "feat: add foundation Zustand stores (settings, project, server, UI, license)"
```

---

## Phase 2: App Shell & Chrome

### Task 6: Shared UI Primitives

**Files:**
- Create: `src/shared/components/MethodBadge.tsx`
- Create: `src/shared/components/PulseDot.tsx`
- Create: `src/shared/components/CopyPill.tsx`
- Create: `src/shared/components/ToastProvider.tsx`
- Create: `src/shared/hooks/useToast.ts`

Build the reusable primitives that appear throughout the app: method badges, pulsing status dots, copyable pills, and the toast notification system.

`MethodBadge` renders GET/POST/PUT/PATCH/DELETE/OPTIONS/HEAD/WH as colored pills (9px bold monospace, min-width 28px). Color mapping: GET=green, POST=accent, PUT=yellow, PATCH=yellow, DELETE=red, OPTIONS=text-1, HEAD=text-1, WH=purple.

`PulseDot` renders a small circle with the pulse animation. Accepts a `color` prop.

`CopyPill` renders a bordered rounded box with monospace text. On click, copies to clipboard via `navigator.clipboard.writeText()`, briefly swaps to "Copied!" in green, reverts after 1500ms.

`ToastProvider` renders a fixed container at bottom-right. `useToast` returns `{ success, error, info }` functions that add toasts. Each toast auto-dismisses after 5 seconds. Stack from bottom.

**Commit:** `feat: add shared UI primitives (badges, pills, dots, toasts)`

---

### Task 7: Titlebar

**Files:**
- Create: `src/shared/components/Titlebar.tsx`
- Create: `src/shared/components/WindowControls.tsx`

Build the 38px titlebar spanning full width. Contains: brand logo, separator, project name, URL pill (using CopyPill), environment tag, server status (using PulseDot), stop server button, and custom window controls (minimize/maximize/close since decorations are off).

The titlebar div is the window drag region — use `data-tauri-drag-region` attribute. Window controls use `getCurrentWindow()` from `@tauri-apps/api/window` for minimize/maximize/close.

Reads from: `useProjectStore` (name), `useServerStore` (running, port, https), `useSettingsStore` (environment).

**Commit:** `feat: add custom titlebar with brand, URL pill, server status, window controls`

---

### Task 8: Status Bar

**Files:**
- Create: `src/shared/components/StatusBar.tsx`
- Create: `src/shared/components/StatusItem.tsx`

Build the 26px status bar spanning full width. `StatusItem` renders a single item with optional dot indicator + text, right border separator. StatusBar renders seven items left-to-right, license tier right-aligned.

Reads from: `useServerStore`, `useLicenseStore`. Endpoint count and request count will come from their respective stores once created — use placeholder counts initially, replace when those stores exist.

**Commit:** `feat: add status bar with server state, port, endpoint/request counts, license tier`

---

### Task 9: Activity Rail

**Files:**
- Create: `src/features/sidebar/ActivityRail.tsx`
- Create: `src/features/sidebar/RailButton.tsx`

Build the 48px vertical icon column. Eight buttons with icons, tooltips, and active state tracking. Clicking calls `useUiStore.setActiveSection()`. The Flows button additionally calls `useUiStore.toggleTile('flow-visualizer')`.

Use SVG icons or Unicode characters for the icon set. RailButton renders a 36x36 button with tooltip (title attribute), three states via conditional classes.

**Commit:** `feat: add activity rail with 8 navigation buttons`

---

### Task 10: Sidebar Shell

**Files:**
- Create: `src/features/sidebar/Sidebar.tsx`
- Create: `src/features/sidebar/SidebarSearch.tsx`
- Create: `src/features/sidebar/CollapsibleSection.tsx`

Build the 220px sidebar container that switches content based on `uiStore.activeSection`. Initially renders the search input and placeholder content for each section. The `EndpointList` (default view) is built in the next task.

`CollapsibleSection` renders a VS Code-style header: arrow (▾/▸), section name (11px bold uppercase), count badge. Clicking toggles via `uiStore.toggleSectionCollapse()`.

**Commit:** `feat: add sidebar shell with search input and collapsible sections`

---

### Task 11: App Shell Assembly

**Files:**
- Create: `src/app/App.tsx`
- Create: `src/app/AppShell.tsx`
- Create: `src/app/useAppInit.ts`
- Create: `src/app/useEventSubscriptions.ts`
- Modify: `src/main.tsx`

Assemble the full app shell:

`useAppInit` loads settings, projects, and license on mount. Sets the initial theme.

`useEventSubscriptions` sets up Tauri event listeners for `request-logged`, `server-status-changed`, `flow-step-progress`, `tunnel-status-changed`, `recording-capture`, `endpoint-reloaded`. Dispatches to appropriate stores.

`AppShell` renders the CSS grid: `grid-template-rows: 38px 1fr 26px; grid-template-columns: 48px 220px 1fr`. Places Titlebar, ActivityRail, Sidebar, TilingContainer (placeholder div for now), StatusBar.

`App` wraps AppShell with ToastProvider, runs useAppInit and useEventSubscriptions.

Update `main.tsx` to render `<App />`.

At this point the app shell should render correctly with titlebar, rail, sidebar, and status bar visible. The content area is a placeholder.

**Commit:** `feat: assemble app shell with grid layout, init, and event subscriptions`

---

## Phase 3: Tiling Window Manager

### Task 12: Tiling Renderer

**Files:**
- Create: `src/shared/tiling/TilingContainer.tsx`
- Create: `src/shared/tiling/TileSplit.tsx`
- Create: `src/shared/tiling/TilePanel.tsx`
- Create: `src/shared/tiling/ResizeHandle.tsx`
- Create: `src/shared/tiling/tileRegistry.ts`

`TilingContainer` reads the layout tree from `useUiStore` and renders it recursively. For `split` nodes it renders `TileSplit`. For `tile` nodes it renders `TilePanel`.

`TileSplit` is a flex container (row for `h`, column for `v`). Children are separated by `ResizeHandle` components.

`TilePanel` renders the tile chrome: 34px header (icon, uppercase title, action buttons), scrollable body. The body renders the component from `tileRegistry` by tile ID. If `flex === 0` (minimized), only the header renders.

`ResizeHandle` renders a 5px divider. Styled with `bg-border` default, `bg-accent` on hover/drag. Shows a subtle center notch.

`tileRegistry` maps tile IDs to React components. Initially maps `feed`, `inspector`, `terminal` to placeholder components. Updated as features are built.

Wire into `AppShell` replacing the content area placeholder.

**Commit:** `feat: add tiling window manager with recursive rendering and tile chrome`

---

### Task 13: Tile Resize

**Files:**
- Create: `src/shared/tiling/useTileResize.ts`
- Modify: `src/shared/tiling/ResizeHandle.tsx`

Implement the resize interaction per spec:

`useTileResize` hook accepts refs to the two adjacent siblings. On mousedown: record starting flex values, compute total available size. On mousemove: calculate delta, compute new sizes (clamped to 80px min), convert to flex ratios, call `uiStore.updateTileFlex()`. On mouseup: cleanup.

During drag: set `user-select: none` on body, override cursor, disable pointer-events on iframes. Add `.dragging` class to handle for accent highlight.

**Commit:** `feat: add tile resize with flex-based proportional resizing`

---

### Task 14: Tile Actions — Maximize, Minimize, Detach, Split

**Files:**
- Modify: `src/shared/tiling/TilePanel.tsx`
- Create: `src/shared/tiling/useTileActions.ts`

Implement all four tile header action buttons:

- **Maximize**: Calls `uiStore.maximizeTile(id)`. Renders a single-tile layout. Escape key or clicking again calls `uiStore.restoreFromMaximize()`.
- **Minimize**: Calls `uiStore.minimizeTile(id)`. TilePanel renders header-only when `flex === 0`. Clicking header restores by setting flex back to 1.
- **Detach**: Creates a new Tauri `WebviewWindow` with the tile content. Calls `uiStore.detachTile()`. On window close event, calls `uiStore.reattachTile()`.
- **Split**: Clones the tile into a new split node at the current position. The parent becomes a split with two children (original + clone).

**Commit:** `feat: add tile maximize, minimize, detach, and split actions`

---

### Task 15: Tile Drag-to-Rearrange

**Files:**
- Create: `src/shared/tiling/useTileDrag.ts`
- Create: `src/shared/tiling/DropZone.tsx`
- Modify: `src/shared/tiling/TilePanel.tsx`

Implement drag-to-rearrange:

`useTileDrag` hook on the tile header (where `cursor: grab` is set). On mousedown (not on action buttons/resize): enter drag mode. Render the tile as a floating semi-transparent overlay following the cursor.

`DropZone` components appear on other tiles during drag. Each tile shows five drop regions (top/bottom/left/right = split in that direction, center = swap). Visual indicators show where the tile will land.

On drop: remove tile from source position in tree, insert at target position. Clean up empty split nodes.

**Commit:** `feat: add tile drag-to-rearrange with drop zones`

---

## Phase 4: Core Feature Tiles

### Task 16: Request Feed — Store + Subscription

**Files:**
- Create: `src/shared/stores/feedStore.ts`
- Create: `src/features/feed/useFeedSubscription.ts`

Build the feed store and real-time event subscription. The store holds an in-memory array of `RequestSummary` items, selected ID, active filters, and search term. `useFeedSubscription` listens to `request-logged` Tauri events and prepends to the store.

**Commit:** `feat: add feed store and real-time request subscription`

---

### Task 17: Request Feed — UI

**Files:**
- Create: `src/features/feed/RequestFeed.tsx`
- Create: `src/features/feed/FeedHeader.tsx`
- Create: `src/features/feed/FeedRow.tsx`
- Create: `src/features/feed/FeedFilters.tsx`
- Modify: `src/shared/tiling/tileRegistry.ts`

Build the feed tile UI. `RequestFeed` renders FeedHeader + react-window `FixedSizeList` (26px row height). `FeedRow` renders the six-column grid. `FeedHeader` renders live dot, count, filter chips, search input. `FeedFilters` renders chip toggles.

Auto-scroll behavior: track whether user is at bottom. If so, auto-scroll on new items. If not, show "New requests" badge.

Register in `tileRegistry`.

**Commit:** `feat: add request feed tile with virtualized scrolling and filters`

---

### Task 18: Inspector — Store + UI

**Files:**
- Create: `src/shared/stores/inspectorStore.ts`
- Create: `src/features/inspector/Inspector.tsx`
- Create: `src/features/inspector/DirectionDiagram.tsx`
- Create: `src/features/inspector/InspectorTabs.tsx`
- Create: `src/features/inspector/OverviewPanel.tsx`
- Create: `src/features/inspector/RequestPanel.tsx`
- Create: `src/features/inspector/ResponsePanel.tsx`
- Create: `src/features/inspector/MatchedRulePanel.tsx`
- Create: `src/features/inspector/JsonViewer.tsx`
- Modify: `src/shared/tiling/tileRegistry.ts`

Build the inspector store (selected request, active tab, loading state) and all UI components. `JsonViewer` renders syntax-highlighted collapsible JSON. `DirectionDiagram` renders the request flow visualization.

Register in `tileRegistry`.

**Commit:** `feat: add inspector tile with direction diagram, tabs, and JSON viewer`

---

### Task 19: Terminal — Commands + UI

**Files:**
- Create: `src/features/terminal/Terminal.tsx`
- Create: `src/features/terminal/TerminalOutput.tsx`
- Create: `src/features/terminal/TerminalInput.tsx`
- Create: `src/features/terminal/TerminalTabs.tsx`
- Create: `src/features/terminal/useTerminalHistory.ts`
- Create: `src/features/terminal/useTerminalCommands.ts`
- Create: `src/features/terminal/commands/status.ts`
- Create: `src/features/terminal/commands/feed.ts`
- Create: `src/features/terminal/commands/inspect.ts`
- Create: `src/features/terminal/commands/record.ts`
- Create: `src/features/terminal/commands/replay.ts`
- Create: `src/features/terminal/commands/tunnel.ts`
- Create: `src/features/terminal/commands/watch.ts`
- Create: `src/features/terminal/commands/flow.ts`
- Create: `src/features/terminal/commands/help.ts`
- Create: `src/features/terminal/commands/clear.ts`
- Modify: `src/shared/tiling/tileRegistry.ts`

Build the terminal tile. Startup banner reads version from `getVersion()`. Each command file exports a `TerminalCommand` that parses args and calls stores/IPC. Tab completion matches command names. History navigation via up/down. Three tabs: Console, History, Logs.

Register in `tileRegistry`.

**Commit:** `feat: add terminal tile with command system, history, and tab completion`

---

### Task 20: Endpoint List — Sidebar Default View

**Files:**
- Create: `src/shared/stores/endpointStore.ts`
- Create: `src/features/sidebar/EndpointList.tsx`
- Create: `src/features/sidebar/EndpointItem.tsx`
- Modify: `src/features/sidebar/Sidebar.tsx`

Build the endpoint store (list, selected ID, CRUD) and the sidebar endpoint list with four collapsible sections (Mock, Proxy, Webhook, Flows). Each `EndpointItem` renders method badge + path + mode tag (proxy) or count badge (webhook).

**Commit:** `feat: add endpoint sidebar list with collapsible sections and mode indicators`

---

## Phase 5: Endpoint Configuration

### Task 21: Endpoint Config — Shared + Mock

**Files:**
- Create: `src/features/endpoints/EndpointConfig.tsx`
- Create: `src/features/endpoints/EndpointForm.tsx`
- Create: `src/features/endpoints/mock/MockConfig.tsx`
- Create: `src/features/endpoints/mock/ResponseEditor.tsx`
- Create: `src/features/endpoints/mock/VariationList.tsx`
- Create: `src/features/endpoints/mock/VariationEditor.tsx`
- Create: `src/features/endpoints/mock/StrategyPicker.tsx`
- Create: `src/features/endpoints/mock/CallbackEditor.tsx`
- Create: `src/features/endpoints/shared/HeaderEditor.tsx`
- Create: `src/features/endpoints/shared/PathInput.tsx`

Build the endpoint configuration UI. `EndpointForm` handles shared fields. `MockConfig` handles response type, status, headers, body template, delay, variations, callbacks. `ResponseEditor` is a monospace textarea with Handlebars highlighting and live preview. `StrategyPicker` selects static/sequential/random/conditional.

**Commit:** `feat: add mock endpoint configuration with response editor and variations`

---

### Task 22: Endpoint Config — Proxy + Webhook

**Files:**
- Create: `src/features/endpoints/proxy/ProxyConfig.tsx`
- Create: `src/features/endpoints/proxy/AuthConfig.tsx`
- Create: `src/features/endpoints/proxy/MockModeConfig.tsx`
- Create: `src/features/endpoints/proxy/RecordingControls.tsx`
- Create: `src/features/endpoints/webhook/WebhookConfig.tsx`
- Create: `src/features/endpoints/webhook/CaptureList.tsx`

Build proxy config (target URL, auth, recording toggle, mode, path rewrite) and webhook config (forward URL, auto-respond, custom response). `AuthConfig` renders fields based on auth type. `RecordingControls` shows start/stop and session list.

SSRF validation on URL inputs client-side (check against blocked IP ranges before submission).

**Commit:** `feat: add proxy and webhook endpoint configuration`

---

## Phase 6: Flow Visualizer

### Task 23: Flow Store + ReactFlow Setup

**Files:**
- Create: `src/shared/stores/flowStore.ts`
- Create: `src/features/flows/FlowVisualizer.tsx`
- Create: `src/features/flows/FlowToolbar.tsx`
- Modify: `src/shared/tiling/tileRegistry.ts`

Build the flow store (flow list, active flow, drafts, runs) and the base FlowVisualizer tile with ReactFlow canvas, dot grid background, and glassmorphism toolbar overlay.

Lazy-load FlowVisualizer via `React.lazy()` in the tile registry.

**Commit:** `feat: add flow store and base ReactFlow canvas with toolbar`

---

### Task 24: Custom Flow Nodes

**Files:**
- Create: `src/features/flows/NodeChrome.tsx`
- Create: `src/features/flows/nodes/TriggerNode.tsx`
- Create: `src/features/flows/nodes/ResponseNode.tsx`
- Create: `src/features/flows/nodes/BranchNode.tsx`
- Create: `src/features/flows/nodes/ActionNode.tsx`

Build the four custom ReactFlow node types. `NodeChrome` provides shared header (28px, type-colored, collapse toggle, resize grip), body, and port styling. Each node type renders its specific body content and port configuration.

Handle collapse/expand, horizontal resize (140-300px), selection glow, and delay display.

**Commit:** `feat: add custom flow nodes (trigger, response, branch, action) with shared chrome`

---

### Task 25: Flow Connections + Validation

**Files:**
- Create: `src/features/flows/ConnectionLine.tsx`
- Create: `src/features/flows/BrokenConnection.tsx`
- Create: `src/features/flows/FlowValidation.tsx`
- Create: `src/features/flows/useFlowValidation.ts`

Build custom edge rendering (animated dashed beziers, type-colored strokes) and the continuous validation system. Five validation rules enforced on every change. `FlowValidation` renders the toolbar indicator and clickable issue dropdown.

`BrokenConnection` renders red dashed lines with X markers for connections to deleted nodes.

**Commit:** `feat: add flow connections with animated beziers and continuous DAG validation`

---

### Task 26: Flow Play Mode + Recording

**Files:**
- Create: `src/features/flows/PlayMode.tsx`
- Create: `src/features/flows/RecordingMode.tsx`
- Create: `src/features/flows/useFlowExecution.ts`
- Create: `src/features/flows/useFlowRecording.ts`

Build play mode (step-by-step execution with node state animation) and recording mode (tunnel start, capture list, node creation from captures).

Play mode listens to `flow-step-progress` Tauri events and updates node visual states (waiting/active/passed/failed). Recording mode manages tunnel lifecycle and auto-matches captures to existing nodes.

**Commit:** `feat: add flow play mode with step animation and recording mode with tunnel integration`

---

### Task 27: Flow Draft Persistence

**Files:**
- Modify: `src/shared/stores/flowStore.ts`

Add draft auto-save (500ms debounce) and restore logic to the flow store. On every node/edge change, serialize to JSON and save via IPC. On flow open, check for draft first. Add "Draft — unsaved changes" indicator, commit action (deletes draft), and discard action (reloads saved state).

Note: The backend needs a `flow_drafts` table — add an IPC command for draft CRUD or store drafts client-side in localStorage as a fallback until the backend table exists.

**Commit:** `feat: add flow draft auto-save and restore`

---

## Phase 7: Remaining Sidebar Panels

### Task 28: Environment Manager

**Files:**
- Create: `src/shared/stores/environmentStore.ts`
- Create: `src/features/environments/EnvironmentManager.tsx`
- Create: `src/features/environments/EnvironmentEditor.tsx`
- Create: `src/features/environments/VariableRow.tsx`

Build the environment store and sidebar panel. Environment list with active selector (radio buttons). Variable editor as inline-editable table. Secret masking with reveal toggle. Global vs project scope indicator. Conflict indicators when keys overlap.

**Commit:** `feat: add environment manager with variable editor and secret masking`

---

### Task 29: Import/Export

**Files:**
- Create: `src/shared/stores/importExportStore.ts`
- Create: `src/features/import-export/ImportPanel.tsx`
- Create: `src/features/import-export/ImportPreview.tsx`
- Create: `src/features/import-export/ExportPanel.tsx`
- Create: `src/features/import-export/OpenApiImport.tsx`
- Create: `src/features/import-export/PostmanImport.tsx`
- Create: `src/features/import-export/CurlImport.tsx`
- Create: `src/features/import-export/ArchiveImport.tsx`
- Create: `src/features/import-export/RegistryBrowser.tsx`

Build import (OpenAPI, Postman, cURL, archive, registry) and export (OpenAPI, archive, Docker) panels. All imports go through a preview step before committing. Uses Tauri dialog plugin for file selection and save.

**Commit:** `feat: add import/export panels with preview and multiple format support`

---

### Task 30: Settings Panel

**Files:**
- Create: `src/features/settings/SettingsPanel.tsx`
- Create: `src/features/settings/GeneralSettings.tsx`
- Create: `src/features/settings/EditorSettings.tsx`
- Create: `src/features/settings/UpdateSettings.tsx`
- Create: `src/features/settings/McpSettings.tsx`
- Create: `src/features/settings/DeveloperSettings.tsx`
- Create: `src/features/settings/AboutSection.tsx`

Build all settings sections. Theme picker (dark/light/system). Port, tray, boot toggles. Update behavior toggles. MCP config. Developer mode via triple-click on version in About section. All read/write through `settingsStore`.

**Commit:** `feat: add settings panel with all sections`

---

### Task 31: Tunnel Panel

**Files:**
- Create: `src/shared/stores/tunnelStore.ts`
- Create: `src/features/tunnel/TunnelPanel.tsx`
- Create: `src/features/tunnel/TunnelStatus.tsx`

Build tunnel store (status, URL, provider) and sidebar panel. Shows detected provider, binary status, start/stop button, copyable public URL pill. Subscribes to `tunnel-status-changed` events.

**Commit:** `feat: add tunnel panel with provider detection and public URL display`

---

### Task 32: MCP Panel

**Files:**
- Create: `src/shared/stores/mcpStore.ts`
- Create: `src/features/mcp/McpPanel.tsx`
- Create: `src/features/mcp/McpLogViewer.tsx`

Build MCP store and settings sub-panel. Start/stop server, connection info display, live log viewer with level filtering.

**Commit:** `feat: add MCP server panel with log viewer`

---

### Task 33: Contract Validation

**Files:**
- Create: `src/shared/stores/contractStore.ts`
- Create: `src/features/contracts/ContractPanel.tsx`
- Create: `src/features/contracts/SpecLinker.tsx`
- Create: `src/features/contracts/ValidationResults.tsx`
- Create: `src/features/contracts/DriftIndicator.tsx`

Build contract store and panel. Spec linking via file/URL. Drift detection via hash comparison. Validation results in inspector's Matched Rule tab.

**Commit:** `feat: add contract validation with spec linking and drift detection`

---

### Task 34: Licensing

**Files:**
- Create: `src/features/licensing/LicenseGate.tsx`
- Create: `src/features/licensing/UpgradePrompt.tsx`
- Create: `src/features/licensing/LicenseActivation.tsx`

Build `LicenseGate` wrapper, upgrade prompt, and activation flow. Wrap all pro-gated features (flows, environments, contracts, tunnels).

**Commit:** `feat: add license gate with upgrade prompts and activation flow`

---

### Task 35: Recordings Panel

**Files:**
- Create: `src/shared/stores/recordingStore.ts`
- Create: `src/features/sidebar/RecordingsList.tsx`

Build recording store (sessions, replay state) and sidebar panel showing recording sessions with replay controls.

**Commit:** `feat: add recordings sidebar panel with session list and replay`

---

## Phase 8: Cross-Cutting Concerns

### Task 36: Keyboard Shortcuts

**Files:**
- Create: `src/shared/hooks/useKeyboard.ts`
- Modify: `src/app/App.tsx`

Build global keyboard shortcut handler. Context-aware — Delete only fires in flow editor, Ctrl+N only when not in input. Register all shortcuts from the design doc. Mount in App.

**Commit:** `feat: add global keyboard shortcuts with context awareness`

---

### Task 37: Undo/Redo

**Files:**
- Create: `src/shared/stores/operationStore.ts`
- Modify: `src/shared/hooks/useKeyboard.ts`

Build operation store wrapping the backend's `operations` table. Ctrl+Z/Ctrl+Shift+Z dispatch undo/redo. Operations are pushed by endpoint, flow, and environment mutations.

**Commit:** `feat: add undo/redo system backed by operations table`

---

### Task 38: UI State Persistence

**Files:**
- Create: `src/shared/hooks/useStatePersistence.ts`
- Modify: `src/app/useAppInit.ts`
- Modify: `src/shared/stores/uiStore.ts`

Build debounced (1 second) persistence of UI state to the backend's `ui_state` table. Save on layout change, tab switch, section collapse, selection change. Restore on app launch before first render. Per-project state via `project_id` key.

Note: The backend needs a `ui_state` table — add IPC commands for save/load or use localStorage as fallback until backend support exists.

**Commit:** `feat: add per-project UI state persistence with debounced saves`

---

### Task 39: Error Reporting

**Files:**
- Create: `src/shared/hooks/useErrorReporting.ts`
- Modify: `src/app/App.tsx`

Set up `window.onerror` and `window.onunhandledrejection` handlers that call `errorCommands.reportJsError()` with stack trace and breadcrumbs. Ctrl+Shift+B triggers manual report generation. Developer mode toggle via Ctrl+Shift+D.

**Commit:** `feat: add JS error reporting with breadcrumbs and manual bug reports`

---

### Task 40: Accessibility

**Files:**
- Modify: various component files

Add across all components:
- `aria-label` on all icon-only buttons (rail, tile actions, feed star)
- Visible focus rings (accent outline, 2px offset)
- Keyboard navigation on feed rows (arrow keys, Enter to select)
- `role` attributes on interactive elements
- `prefers-reduced-motion` media query disabling pulse, blink, and dash-flow animations
- Color is never sole indicator (method badges have text, status has codes)

**Commit:** `feat: add accessibility — aria labels, focus rings, keyboard nav, reduced motion`

---

### Task 41: Performance Optimization

**Files:**
- Modify: `src/features/feed/FeedRow.tsx`
- Modify: `src/features/sidebar/EndpointItem.tsx`
- Modify: `src/shared/tiling/tileRegistry.ts`

Wrap `FeedRow` and `EndpointItem` in `React.memo` with stable keys. Confirm FlowVisualizer is lazy-loaded via `React.lazy()` + Suspense with loading skeleton in the tile registry. Verify debounced persistence timings (UI state 1s, flow drafts 500ms).

**Commit:** `feat: add React.memo wrappers, lazy loading, and debounce verification`

---

## Phase 9: Integration & Polish

### Task 42: Wire All Sidebar Sections

**Files:**
- Modify: `src/features/sidebar/Sidebar.tsx`

Connect all sidebar panels to the section switcher. Each rail button now renders its actual content panel. Verify all transitions work.

**Commit:** `feat: wire all sidebar panels to activity rail sections`

---

### Task 43: Feed → Inspector → Endpoint Flow

**Files:**
- Modify: various store files

Verify the full user flow: click feed row → inspector loads details → "Edit Endpoint" link selects endpoint in sidebar → endpoint config opens. Ensure cross-store communication works correctly.

**Commit:** `feat: verify and fix feed-to-inspector-to-endpoint navigation flow`

---

### Task 44: Flow Visualizer ↔ Sidebar Integration

**Files:**
- Create: `src/features/sidebar/FlowsList.tsx`
- Modify: `src/features/sidebar/Sidebar.tsx`

Build the flows sidebar list. Clicking a flow in the sidebar opens the flow visualizer tile with that flow loaded. Toggling the Flows rail button injects/removes the tile from the tiling tree.

**Commit:** `feat: add flows sidebar list with visualizer tile integration`

---

### Task 45: Final Integration Test

**Files:** None new

Verify the complete application:
1. App shell renders with all five zones
2. Tiling WM: resize, maximize, minimize, detach, split, drag-to-rearrange all work
3. Feed receives mock data and renders virtualized list
4. Inspector shows request details with direction diagram
5. Terminal executes all commands
6. Sidebar switches between all sections
7. Endpoint CRUD works for all three types
8. Flow visualizer: nodes, connections, validation, play mode
9. Theme switching (dark/light/system)
10. UI state persists across sessions
11. Keyboard shortcuts work
12. License gates block pro features for free tier

Run: `bun run vite build && bun run tauri build`
Expected: Build succeeds, app launches and functions correctly.

**Commit:** `feat: final integration verification pass`
