# API Dev Studio — Backend Specification

This document describes the backend architecture for API Dev Studio, a desktop application built for developers who need to simulate, proxy, and inspect APIs during local development. The backend is implemented in Rust using Tauri 2.0 for desktop integration and Axum for the embedded HTTP server.

Use this specification to implement the backend in any systems language with an embedded HTTP server and SQLite database. The existing implementation is the Rust codebase under `src-tauri/` and `crates/`.

---

## What This Application Does

API Dev Studio is a **local development simulation server**. Developers point their code at `localhost:3001` to get fake API responses, proxy to real APIs, or capture webhooks. Everything runs locally — no cloud service, no signup.

The backend is responsible for:
- Running an HTTP server per project that serves mock responses, proxies requests, and captures webhooks
- Storing all project configuration and request history in SQLite
- Processing Handlebars templates with fake data generation
- Importing/exporting OpenAPI specs, Postman collections, and project archives
- Exposing an MCP (Model Context Protocol) server for AI tool integration
- Managing tunnel processes (cloudflared/ngrok) for public URL access
- Generating self-signed TLS certificates
- Crash reporting with privacy-safe redaction

---

## Workspace Structure

The Rust code is organized as a Cargo workspace with three crates:

```
desktop/
├── Cargo.toml              # Workspace root (resolver = "2")
├── crates/
│   ├── core/               # Shared library — all business logic
│   └── cli/                # Standalone CLI binary
└── src-tauri/              # Tauri desktop app layer
```

| Crate | Name | Version | Purpose |
|-------|------|---------|---------|
| `crates/core` | `apidevstudio-core` | 0.3.0 | Database, models, HTTP server, templates, import/export, MCP, validation, TLS |
| `crates/cli` | `apidev` | 0.2.3 | Command-line interface, reuses core directly |
| `src-tauri` | `api-dev-studio` | 0.4.44 | Tauri desktop shell, managers, IPC commands, error reporting |

The core library is the foundation — both the desktop app and the CLI import it. The desktop app adds window management, system tray, auto-update, and deep linking. The CLI adds a terminal interface with the same capabilities.

---

## Projects

A project is the top-level container. Each project represents one API the user is working with (e.g., "Stripe Integration", "Mobile App Backend"). A project has a port number, and when the user starts it, a local HTTP server runs on that port.

### Data Model

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID v4 | Primary key, generated on creation |
| `name` | String | User-visible project name |
| `description` | String (optional) | Free-text description |
| `port` | u16 | Server port (1024–65535, default 3001) |
| `is_running` | bool | Whether the server is currently active |
| `archived` | bool | Soft-delete flag |
| `settings` | JSON object | Nested configuration (see below) |
| `path` | String | Filesystem path to the project folder |
| `default_environment_id` | UUID (optional) | Active environment |
| `created_at` | RFC3339 timestamp | Creation time |
| `updated_at` | RFC3339 timestamp | Last modification time |

### Project Settings

Stored as a JSON blob in the `settings` column:

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `cors.enabled` | bool | true | Whether the server adds CORS headers |
| `https.enabled` | bool | false | Serve over HTTPS with self-signed cert |
| `https.cert_path` | String (optional) | — | Custom certificate path |
| `https.key_path` | String (optional) | — | Custom key path |
| `logging.enabled` | bool | true | Log requests to the database |
| `logging.max_requests` | usize | 500 | Auto-cleanup threshold |
| `webhook.timeout_ms` | u64 | 30000 | Outbound webhook timeout |
| `contract_spec_path` | String (optional) | — | Local OpenAPI spec for validation |
| `contract_spec_url` | String (optional) | — | Remote OpenAPI spec URL |
| `contract_spec_hash` | String (optional) | — | SHA-256 for drift detection |

### Operations

- Create, read, update, delete, duplicate, archive/restore
- Free users are limited to 3 projects; Pro users have unlimited
- When a project is deleted, all its endpoints, flows, environments, and request history are cascade-deleted
- On app startup, all `is_running` flags are reset to false (clean slate after crash)

### Project Folders

Each project gets a filesystem directory at the platform-specific app data location:

| Platform | Path |
|----------|------|
| Windows | `%APPDATA%\api-dev-studio\projects\{project-id}\` |
| macOS | `~/Library/Application Support/api-dev-studio/projects/{id}\` |
| Linux | `~/.local/share/api-dev-studio/projects/{id}\` |

The folder contains `endpoints.json` and `project.json` for JSON-mode serving (used by the CLI).

---

## Three Types of Endpoints

Every project contains endpoints. An endpoint is a URL path (like `/api/users/{id}`) with an HTTP method (GET, POST, etc.). There are three fundamentally different kinds.

### Shared Fields

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID v4 | Primary key |
| `project_id` | UUID | Parent project |
| `endpoint_type` | Enum | `mock`, `webhook`, or `proxy` |
| `name` | String | User-visible label |
| `path` | String | URL path in OpenAPI format (`/api/users/{id}`) |
| `method` | Enum | `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`, `HEAD` |
| `enabled` | bool | Whether the endpoint responds to requests |
| `config` | JSON object | Type-specific configuration (see below) |
| `operation_id` | String (optional) | Preserved from OpenAPI import |
| `folder_path` | String | Organizational grouping path |
| `created_at` | RFC3339 | Creation time |
| `updated_at` | RFC3339 | Last modification time |

### Path Parameter Compilation

OpenAPI-style path parameters (`{id}`, `{userId}`) are compiled to regex patterns at server start:

```
Input:   /api/users/{id}/posts/{postId}
Regex:   ^/api/users/([^/]+)/posts/([^/]+)$
Params:  ["id", "postId"]
```

This compilation happens once when the server starts and again when endpoints are reloaded. The compiled regex and parameter names are stored together as a `CompiledEndpoint`.

---

### Mock Endpoints — "I want to fake an API response."

The user defines what comes back when something hits this endpoint. A single endpoint can have multiple response variations, and the user picks a strategy for how they're selected.

#### Response Configuration

| Field | Type | Description |
|-------|------|-------------|
| `response_type` | Enum | `static`, `sequential`, `random`, or `conditional` |
| `status_code` | u16 | HTTP status code (e.g., 200, 404, 500) |
| `headers` | Map<String, String> | Response headers (support `{{env.VAR}}` substitution) |
| `body` | String | Handlebars template for the response body |
| `delay` | u64 (optional) | Milliseconds to wait before responding |
| `variations` | Array (optional) | Alternative responses |
| `strict_templates` | bool | Default true. When false, missing variables render as empty strings |
| `callbacks` | Array (optional) | Fire-and-forget outbound requests after responding |

#### Response Selection Strategies

| Strategy | Behavior |
|----------|----------|
| **Static** | Always returns the base response. Ignores variations. |
| **Sequential** | Cycles through variations in order, wrapping around. A per-endpoint counter tracks position. |
| **Random** | Picks a variation at random. If variations have `weight` values (u8), selection is weighted. |
| **Conditional** | Evaluates each variation's `condition` string against the request context. Returns the first match. Falls back to the base response. |

#### Response Variations

Each variation has:

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Unique identifier |
| `status_code` | u16 | Override status code |
| `headers` | Map | Override headers |
| `body` | String | Override body template |
| `delay` | u64 (optional) | Override delay |
| `weight` | u8 (optional) | For weighted random selection |
| `condition` | String (optional) | For conditional matching |
| `callbacks` | Array (optional) | Override callbacks |

#### Callbacks

Callbacks fire asynchronously after the main response is sent (fire-and-forget). Each callback has its own delay.

| Field | Type | Description |
|-------|------|-------------|
| `delay_ms` | u64 | Wait before firing |
| `url` | String | Target URL (SSRF-validated) |
| `method` | String | HTTP method |
| `headers` | Map | Request headers |
| `body` | String | Handlebars template body |

#### Mock Handler Pipeline

When a request hits a mock endpoint:

1. Select the response based on `response_type` (static, sequential, random, conditional)
2. Apply `delay` (async sleep) if configured
3. Render the `body` through Handlebars with the full request context (params, query, body, headers, env vars)
4. Substitute `{{env.VAR}}` in response headers
5. Fire callbacks asynchronously, each with its own delay and SSRF-validated URL
6. Trigger any active flows matching this endpoint
7. Return the rendered response

---

### Proxy Endpoints — "I want to forward requests to a real API."

The user points an endpoint at a real URL. Requests pass through. The tool can record responses for later mock playback.

#### Proxy Configuration

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `target_url` | String | — | Base URL to forward to |
| `change_origin` | bool | true | Rewrite the Host header |
| `preserve_host_header` | bool | false | Keep original Host header |
| `follow_redirects` | bool | true | Follow HTTP redirects |
| `max_redirects` | u32 | 10 | Maximum redirect hops (each SSRF-validated) |
| `timeout` | u64 | 30000 | Request timeout in milliseconds |
| `record_responses` | bool | false | Save responses for mock replay |
| `auth` | Object (optional) | — | Inject authentication |
| `mode` | Enum | `live` | `live` (forward) or `mock` (serve recordings) |
| `mock_selection` | Enum | `most_recent` | How to pick recordings in mock mode |
| `mock_match` | Object (optional) | — | Field matching config for recordings |
| `path_rewrite` | String (optional) | — | Template for path transformation |

#### Authentication Injection

| Auth Type | Fields |
|-----------|--------|
| **Bearer** | `token` — added as `Authorization: Bearer {token}` |
| **Basic** | `username`, `password` — base64-encoded |
| **ApiKey** | `header_name`, `token` — added as custom header |

#### Mock Selection Strategies (for Mock Mode)

| Strategy | Behavior |
|----------|----------|
| `most_recent` | Return the most recently recorded response |
| `random` | Pick a random recording |
| `sequential` | Cycle through recordings in order |
| `match_field` | Match a specific request field to a recorded field |

#### Proxy Handler Pipeline — Live Mode

1. Build outbound request to `target_url` with the request path appended
2. Apply `path_rewrite` template if configured (supports `{{params.id}}` substitution)
3. Apply authentication (Bearer, Basic, or ApiKey header)
4. Send request via HTTP client with configured timeout
5. Follow redirects up to `max_redirects`, SSRF-validating each hop
6. If `record_responses` is enabled, store the response as a recording (max 50 per endpoint)
7. Return the upstream response to the client

#### Proxy Handler Pipeline — Mock Mode

1. Look up recordings for this endpoint in the local database
2. Select a recording based on `mock_selection` strategy
3. Return the recorded response

---

### Webhook Endpoints — "I want to receive and inspect incoming requests."

The simplest type. Anything that hits the endpoint gets logged. The endpoint auto-responds with 200 OK (or a custom response).

#### Webhook Configuration

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `forward_to` | String (optional) | — | URL to forward the request to |
| `forward_headers` | bool | true | Pass through original headers |
| `auto_respond` | bool | true | Respond immediately (don't wait for forward) |
| `response_body` | String (optional) | — | Custom auto-response body |

#### Webhook Handler Pipeline

1. Validate `forward_to` URL if set (SSRF protection)
2. If `auto_respond` is true: respond immediately, then forward in the background
3. If `auto_respond` is false: wait for the forwarded response and relay it back
4. Log the request with all headers and body

---

## HTTP Server Architecture

Each project gets its own embedded Axum HTTP server instance on a configurable port.

### Server Lifecycle

```
Create server from database (load endpoints, settings, environments)
    ↓
Compile endpoint paths to regex patterns
    ↓
Bind to 127.0.0.1:{port} (HTTP or HTTPS)
    ↓
Accept requests → match endpoint → route to handler → log request
    ↓
Graceful shutdown via oneshot channel signal
```

### Server Configuration

| Setting | Value | Description |
|---------|-------|-------------|
| Host | Always `127.0.0.1` | Localhost only |
| Port | 1024–65535 | User-configurable, default 3001 |
| CORS | Configurable | Adds permissive CORS headers when enabled |
| HTTPS | Optional | Uses self-signed or custom certificates via rustls |
| Body limit | 10 MiB | Maximum request body size |

### Port Allocation

When starting a server:
1. Validate port is in non-privileged range (1024–65535)
2. Test availability with TCP bind
3. If taken, search incrementally up to +100 ports
4. Return error with suggestion if all taken

### Request Processing Pipeline

Every incoming request goes through these steps:

1. **Extract request info** — Method, path, query string, headers, body (up to 10 MiB)
2. **Determine client IP** — Socket address is trusted; `X-Forwarded-For` is stored but never trusted for access control
3. **Match endpoint** — Iterate compiled endpoints, match by method + path regex. First match wins.
4. **Route to handler** — Dispatch to mock, webhook, or proxy handler based on endpoint type
5. **Log request** — If logging is enabled, store request + response in the local database
6. **Enforce limits** — Auto-cleanup when requests exceed the per-project max (default 500)
7. **Return response** — Or 404 if no endpoint matched

### Application State

The server holds shared state behind appropriate locks:

| State | Synchronization | Description |
|-------|----------------|-------------|
| Compiled endpoints | `RwLock<Vec>` | Read-heavy, write on reload |
| Sequential counters | `RwLock<HashMap>` | Per-endpoint response cycling counter |
| Environment variables | `RwLock<HashMap>` | Loaded at server start, updated on environment change |
| Recording session | `RwLock<Option>` | Active recording session ID and start time |
| Active flows | `RwLock<HashMap>` | Enabled flows for this project |
| Database connections | `Arc<Mutex<Connection>>` | One connection per database |

### Two Server Modes

| Mode | Source | Used By |
|------|--------|---------|
| **Database mode** | Loads endpoints and settings from SQLite | Desktop app |
| **JSON mode** | Loads from `project.json` + `endpoints.json` on disk | CLI |

In JSON mode, a filesystem watcher (using the `notify` crate) detects changes and hot-reloads endpoints without restarting the server.

---

## Template Engine

Response bodies and callback bodies are processed through Handlebars with custom helpers for fake data generation.

### Template Context

Every template render receives the full request context:

```
{{params.id}}              Path parameters (from URL pattern matching)
{{query.filter}}           Query string parameters
{{body.name}}              Request body fields (dot notation for nested JSON)
{{headers.authorization}}  Request headers
{{env.BASE_URL}}           Environment variables
```

### Fake Data Helpers

30+ built-in helpers that generate random realistic values on each request:

| Category | Helpers |
|----------|---------|
| **Identity** | `{{uuid}}` |
| **Names** | `{{name}}`, `{{firstName}}`, `{{lastName}}` |
| **Contact** | `{{email}}`, `{{username}}`, `{{password}}`, `{{phone}}` |
| **Address** | `{{address}}`, `{{city}}`, `{{state}}`, `{{zipCode}}`, `{{country}}` |
| **Geo** | `{{latitude}}`, `{{longitude}}` |
| **Web** | `{{domainSuffix}}`, `{{ipv4}}`, `{{ipv6}}`, `{{userAgent}}` |
| **Company** | `{{companyName}}` |
| **Text** | `{{word}}`, `{{sentence}}`, `{{paragraph}}` |

### Strict vs Lenient Mode

| Mode | Behavior | Default |
|------|----------|---------|
| **Strict** | Missing variables produce clear error messages | Yes |
| **Lenient** | Missing variables render as empty strings | No |

Configured per-endpoint via the `strict_templates` boolean on the response config.

---

## Database Layer

### Two Databases, Split by Sensitivity

| Database | File | Contents | Shareable |
|----------|------|----------|-----------|
| **project.db** | `~/.apidev/project.db` | Projects, endpoints, flows, environments, settings, operations | Yes — safe to commit |
| **local.db** | `~/.apidev/local.db` | Requests, recordings (contain auth headers, tokens, cookies) | No — gitignored |

Both are SQLite databases accessed via `rusqlite` with bundled SQLite. Each database gets a single connection wrapped in `Arc<Mutex<Connection>>` (using `parking_lot::Mutex` for performance).

### Critical Deadlock Rule

Always drop the database lock before calling any method that acquires it:

```
CORRECT: Lock → use → drop → call another method
WRONG:   Lock → call another method → deadlock
```

### Schema — project.db

```sql
CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    port INTEGER NOT NULL,
    is_running INTEGER DEFAULT 0,
    archived INTEGER DEFAULT 0,
    settings TEXT NOT NULL,                  -- JSON blob
    path TEXT DEFAULT '',
    default_environment_id TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE endpoints (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('mock', 'webhook', 'proxy')),
    name TEXT NOT NULL,
    path TEXT NOT NULL,
    method TEXT NOT NULL,
    enabled INTEGER DEFAULT 1,
    config TEXT NOT NULL,                    -- JSON blob (type-specific)
    operation_id TEXT,
    folder_path TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE INDEX idx_endpoints_project_id ON endpoints(project_id);
CREATE INDEX idx_endpoints_project_method_path ON endpoints(project_id, method, path);

CREATE TABLE environments (
    id TEXT PRIMARY KEY,
    project_id TEXT,                         -- NULL = global environment
    name TEXT NOT NULL,
    variables TEXT NOT NULL,                  -- JSON array of {key, value, is_secret, enabled}
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE flows (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    steps TEXT NOT NULL,                      -- JSON array of flow steps
    enabled INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE flow_runs (
    id TEXT PRIMARY KEY,
    flow_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    status TEXT NOT NULL,                     -- running | completed | failed | timed_out
    steps_status TEXT NOT NULL,               -- JSON array of per-step results
    started_at TEXT,
    completed_at TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (flow_id) REFERENCES flows(id) ON DELETE CASCADE
);

CREATE TABLE app_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),   -- Singleton row
    theme TEXT DEFAULT 'dark',
    default_port INTEGER DEFAULT 3001,
    close_to_tray INTEGER DEFAULT 0,
    minimize_on_start INTEGER DEFAULT 0,
    scrollbar_always_visible INTEGER DEFAULT 0,
    confirm_before_delete INTEGER DEFAULT 1,
    animations_enabled INTEGER DEFAULT 1,
    check_updates_on_launch INTEGER DEFAULT 1,
    auto_download_updates INTEGER DEFAULT 1,
    auto_install_updates INTEGER DEFAULT 0,
    start_on_boot INTEGER DEFAULT 0,
    mcp_port INTEGER DEFAULT 3100,
    mcp_auto_start INTEGER DEFAULT 0,
    mcp_logging_mode TEXT DEFAULT 'rolling',
    license_key TEXT,
    license_email TEXT,
    license_status TEXT DEFAULT 'free',
    license_activated_at TEXT,
    machine_id TEXT,
    developer_mode INTEGER DEFAULT 0,
    error_reporting_enabled INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE operations (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    type TEXT NOT NULL,
    description TEXT NOT NULL,
    changes TEXT NOT NULL,                    -- JSON: serialized undo data
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    undone_at TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE INDEX idx_operations_project_id ON operations(project_id);
CREATE INDEX idx_operations_created_at ON operations(created_at);

CREATE TABLE error_reports (
    id TEXT PRIMARY KEY,
    report_type TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    developer_mode INTEGER DEFAULT 0,
    data TEXT NOT NULL,                       -- JSON: report metadata
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### Schema — local.db

```sql
CREATE TABLE requests (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    endpoint_id TEXT,
    method TEXT NOT NULL,
    path TEXT NOT NULL,
    query TEXT,                               -- JSON map
    headers TEXT NOT NULL,                    -- JSON map (contains auth tokens!)
    body TEXT,
    status_code INTEGER NOT NULL,
    response_headers TEXT,                   -- JSON map
    response_body TEXT,
    ip TEXT,                                 -- Direct connection IP (trusted)
    forwarded_for TEXT,                      -- X-Forwarded-For (informational)
    session_id TEXT,                          -- Groups recordings into sessions
    duration INTEGER,                        -- Milliseconds
    is_starred INTEGER DEFAULT 0,
    is_recording INTEGER DEFAULT 0,
    tags TEXT DEFAULT '[]',                   -- JSON array
    timestamp TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_requests_project_id ON requests(project_id);
CREATE INDEX idx_requests_endpoint_id ON requests(endpoint_id);
CREATE INDEX idx_requests_timestamp ON requests(timestamp DESC);
CREATE INDEX idx_requests_recordings ON requests(endpoint_id, is_recording, timestamp DESC);
CREATE INDEX idx_requests_project_method_status ON requests(project_id, method, status_code, timestamp DESC);
CREATE INDEX idx_requests_project_starred ON requests(project_id, is_starred, timestamp DESC);
```

### Migrations

Schema migrations are additive (`ALTER TABLE ADD COLUMN` with defaults) and run automatically on startup. No down migrations — the database only moves forward.

---

## Request Feed

Every request that hits any endpoint gets logged to `local.db`. This is a high-traffic, real-time stream.

### Request Data Model

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Unique request identifier |
| `project_id` | UUID | Parent project |
| `endpoint_id` | UUID (optional) | Matched endpoint (null for 404s) |
| `method` | String | HTTP method |
| `path` | String | Request path |
| `query` | Map | Query string key-value pairs |
| `headers` | Map | All request headers (sensitive!) |
| `body` | String (optional) | Request body |
| `status_code` | u16 | Response status code |
| `response_headers` | Map | Response headers |
| `response_body` | String (optional) | Response body |
| `ip` | String | Socket address (trusted) |
| `forwarded_for` | String (optional) | X-Forwarded-For (informational only) |
| `session_id` | String (optional) | Recording session grouping |
| `duration` | u64 | Response time in milliseconds |
| `is_starred` | bool | User bookmark flag |
| `tags` | Array | User-defined tags |
| `timestamp` | RFC3339 | When the request arrived |

### Filtering

Requests can be filtered by:
- HTTP method
- Status code
- Starred only
- Limit (default 100)

### Auto-Cleanup

When request count exceeds the project's `max_requests` (default 500), the oldest non-starred requests are deleted. Starred requests are preserved regardless.

### Recordings & Sessions

Proxy recordings are requests with `is_recording = true`. They are grouped into sessions via `session_id`. Sessions track:
- Session ID, request count, first/last timestamp, which endpoints were recorded

Sessions can be replayed against a target URL at configurable speed (1x, 2x, etc.) with optional header overrides. Max 50 recordings per endpoint.

---

## Environment Variables

Key-value pairs injected into templates, URLs, and headers using `{{env.VAR_NAME}}` syntax.

### Data Model

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Environment ID |
| `project_id` | UUID (optional) | Null = global, set = project-scoped |
| `name` | String | Environment name (e.g., "staging") |
| `variables` | Array | List of variable objects |

Each variable:

| Field | Type | Description |
|-------|------|-------------|
| `key` | String | Variable name |
| `value` | String | Variable value |
| `is_secret` | bool | Masked in UI, redacted in error reports |
| `enabled` | bool | Disabled variables are not injected |

### Scoping Rules

- **Global environments** (no `project_id`): Available to all projects
- **Project environments** (with `project_id`): Only visible in that project
- When keys conflict, project-scoped values override globals
- Only one environment is active per project at a time (set via `default_environment_id`)
- Changes take effect immediately on running servers

---

## Flows

Multi-step orchestrations. A flow is a chain of steps: "When a request comes in, wait 2 seconds, then send a callback to URL X, then return a mock response."

### Flow Data Model

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Flow ID |
| `project_id` | UUID | Parent project |
| `name` | String | Flow name |
| `description` | String | Free-text description |
| `steps` | Array | Ordered list of flow steps |
| `enabled` | bool | Whether the flow activates on matching requests |

### Flow Steps

Each step has a trigger and an action:

**Triggers:**

| Trigger | Fields | Description |
|---------|--------|-------------|
| `IncomingRequest` | `endpoint_id` | Fires when a request hits this endpoint |
| `Delay` | `delay_ms` | Fires after a wait period |
| `AfterStep` | `step_id` | Fires after another step completes |

**Actions:**

| Action | Fields | Description |
|--------|--------|-------------|
| `MockResponse` | `endpoint_id` | Return a mock response |
| `SendCallback` | `callback` (CallbackConfig) | Fire an outbound HTTP request |
| `ProxyForward` | `endpoint_id` | Forward through a proxy endpoint |

### Flow Execution

When an incoming request matches an enabled flow's trigger endpoint:
1. The flow activates and begins executing steps
2. Steps run according to their triggers (immediately, after delay, or after another step)
3. Each step's action executes (respond, callback, proxy)
4. A `FlowRun` record tracks the execution with per-step status

### Flow Run Tracking

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Run ID |
| `flow_id` | UUID | Parent flow |
| `status` | Enum | `running`, `completed`, `failed`, `timed_out` |
| `steps_status` | Array | Per-step: `pending`, `running`, `completed`, `failed`, `skipped` |
| `started_at` | RFC3339 | Execution start |
| `completed_at` | RFC3339 (optional) | Execution end |

---

## Import & Export

### Import Formats

| Format | Source | Notes |
|--------|--------|-------|
| **OpenAPI 3.0/3.1** | JSON or YAML file, or remote URL | Parses spec, resolves `$ref` references, generates mock response bodies from schemas |
| **Postman Collections** | v2.0/v2.1 JSON | Resolves Postman variables, shows warnings for untranslatable features |
| **cURL Commands** | Pasted string | Extracts method, URL, headers, body, auth |
| **Project Archives** | `.apidev.zip` file | Contains manifest, project config, and all endpoints |
| **API Registry** | Catalog of popular APIs | Browse and import Stripe, GitHub, Twilio, etc. |

#### OpenAPI Import Pipeline

```
Parse spec (JSON/YAML via openapiv3 crate)
    ↓
Resolve $ref references within the spec
    ↓
Convert each path + method → Endpoint with appropriate EndpointConfig
    ↓
Generate mock response bodies from schema definitions (examples or fake data)
    ↓
Preserve operationId → operation_id
    ↓
Return Vec<Endpoint> for bulk insertion
```

Remote specs are fetched via HTTP GET with SSRF validation.

### Export Formats

| Format | Output | Notes |
|--------|--------|-------|
| **OpenAPI 3.0** | JSON or YAML | Generates spec from endpoints, infers schemas from response bodies |
| **Project Archive** | `.apidev.zip` | Manifest + project.json + endpoints.json |
| **Docker Package** | Dockerfile + docker-compose.yml + data | Run mock server in CI/production |

#### Archive Structure

```
project.apidev.zip
├── manifest.json          # Archive format version and metadata
├── project.json           # Project name, description, port, settings
└── endpoints.json         # Complete endpoint configurations
```

---

## Contract Validation

Users link an OpenAPI spec to a project, then the tool validates whether live requests and responses conform to that spec.

### Validation Checks

- Path exists in spec
- Method is allowed for the path
- Required parameters are present
- Request body matches schema
- Response status code is expected

### Drift Detection

The spec's SHA-256 hash is stored in `contract_spec_hash`. On subsequent validations, the hash is compared to detect changes in the upstream spec.

---

## SSRF Protection

All outbound HTTP requests — proxy forwarding, webhook forwarding, callbacks, remote spec fetching — pass through SSRF validation.

### Blocked IP Ranges

| Range | Description |
|-------|-------------|
| `127.0.0.0/8` | Localhost |
| `10.0.0.0/8` | RFC1918 private |
| `172.16.0.0/12` | RFC1918 private |
| `192.168.0.0/16` | RFC1918 private |
| `169.254.0.0/16` | Link-local |
| `224.0.0.0/4` | Multicast |
| `240.0.0.0/4` | Reserved |
| `::1` | IPv6 localhost |
| `fc00::/7` | IPv6 unique local |
| `fe80::/10` | IPv6 link-local |

### DNS Pinning

The hostname is resolved once and the resolved IP addresses are validated. The request then uses the pinned IPs directly, preventing DNS rebinding attacks where a hostname resolves to a public IP on first lookup but a private IP on subsequent lookups.

### Redirect Validation

Each redirect hop (up to `max_redirects`, default 10) is individually SSRF-validated. A redirect to a private IP is blocked even if the original URL was public.

### Input Validation

| Input | Rule |
|-------|------|
| Ports | Must be 1024–65535 (non-privileged) |
| UUIDs | Must match UUID format |
| Endpoint paths | Safe URL characters only, no wildcards |
| Outbound URLs | Full SSRF validation |

---

## MCP Server

Exposes the application's capabilities to AI coding assistants (Claude Code, Cursor, etc.) via a JSON-RPC HTTP interface.

### Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| Port | 3100 | HTTP server port |
| Host | `127.0.0.1` | Always localhost (hardcoded, not configurable) |
| Logging mode | `rolling` | `off`, `rolling` (in-memory ring buffer), or `persist` (files) |
| Buffer size | 10,000 | Maximum log entries in rolling mode |

### HTTP Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/mcp` | POST | JSON-RPC request/response |
| `/mcp/sse` | GET | Server-Sent Events for live log streaming |

### JSON-RPC Methods

| Method | Description |
|--------|-------------|
| `initialize` | Client handshake, returns server capabilities |
| `tools/list` | Returns the full tool catalog |
| `tools/call` | Invokes a specific tool |

### Registered Tools

| Category | Tools |
|----------|-------|
| Projects | create, get, list, update, delete, duplicate, archive |
| Endpoints | create, get, list, update, delete |
| Requests | get, search, replay |
| Flows | create, trigger, get logs |
| Import | OpenAPI, Postman, cURL |
| Export | OpenAPI, project archives |
| Error Reports | get, list, replay |

### Security

- **Localhost only**: The host is hardcoded to `127.0.0.1`. External access is impossible.
- **No shell execution**: Tools only interact with the database and HTTP server.
- **Log path safety**: Log file paths are auto-generated, not user-provided.

---

## Public URL Tunneling

Makes a locally running project accessible from the internet via a public URL. Used for testing webhooks from external services that can't reach localhost.

### Supported Providers

| Provider | Management | Notes |
|----------|-----------|-------|
| cloudflared | Auto-managed | Can be auto-downloaded by the app |
| ngrok | Manual install | User must install separately |

### Tunnel Lifecycle

1. **Detection**: Find binaries in PATH via `which` (Unix) / `where` (Windows)
2. **Start**: Spawn `cloudflared tunnel --url http://localhost:{port}` as a child process
3. **URL extraction**: Parse the public URL from process output
4. **Tracking**: Store process handle and tunnel info per project
5. **Stop**: Terminate the child process

### Security

- Only executes binaries found in PATH or downloaded to the app's managed directory
- No arbitrary user-provided paths accepted

---

## HTTPS / TLS Certificates

Users can enable HTTPS on any project. The tool generates self-signed certificates for localhost.

### Capabilities

| Function | Description |
|----------|-------------|
| Generate cert | Create self-signed certificate using `rcgen` |
| Load or generate | Reuse existing cert from `~/.apidev/certs/` or create new |
| Load rustls config | Configure `axum-server` TLS from cert + key PEM files |
| Trust instructions | Platform-specific steps for trusting the CA in OS/browser |

Certificates are stored at `~/.apidev/certs/` and reused across server restarts.

---

## Error Reporting

Automatic crash capture and manual bug report generation with privacy-safe redaction.

### Collection Mechanisms

| Trigger | Description |
|---------|-------------|
| **Rust panic** | Global panic hook captures stack trace, generates report |
| **JavaScript error** | Frontend sends errors via `report_js_error` command |
| **Manual** | User triggers via Ctrl+Shift+B |
| **Breadcrumbs** | Ring buffer of last 1,000 events (command invocations, state changes) |

Every Tauri command is wrapped in a `track_command()` function that logs the command name before and after execution.

### Report Contents

| Section | Description |
|---------|-------------|
| App metadata | Version (GUI, CLI, Core), build info (mode, commit, date) |
| Platform | OS, architecture |
| Error details | Type, message, stack trace, source location |
| Application state | Projects, endpoints, settings snapshot |
| Breadcrumbs | Last 1,000 user actions |
| HTTP activity | Recent requests |
| System diagnostics | System info |
| Logs | Recent log entries |

### Privacy Redaction

Before reports are shared, sensitive data is automatically redacted:
- Authorization headers
- API keys and tokens
- Cookie values
- Environment variable values marked `is_secret`
- License keys

### Report Storage

```
{app-data-dir}/error_reports/{report-id}/
├── report.json              # Full report
├── breadcrumbs.json         # Event trail
├── state.json               # Application state snapshot
└── redacted.json            # Sanitized version safe for sharing
```

Developer mode (Ctrl+Shift+D, triple-press on Settings page) enables verbose logging and additional diagnostic info.

---

## Tauri Application Layer

The desktop-specific layer wraps the core library with window management, IPC commands, and lifecycle management.

### Application Startup Sequence

```
Initialize databases (project.db + local.db)
    ↓
Create breadcrumb collector (1,000-event ring buffer)
    ↓
Build Tauri app with plugins
    ↓
Setup: Initialize managers, install panic handler, create system tray
    ↓
Reset all is_running flags (clean state after crash)
    ↓
Register ~70 IPC commands
    ↓
Run event loop
```

### Tauri Plugins

| Plugin | Purpose |
|--------|---------|
| `deep-link` | Handle `apidevstudio://` URLs |
| `single-instance` | Enforce single window (free tier), forward deep links |
| `window-state` | Save/restore window position and size |
| `updater` | Check GitHub releases for updates |
| `autostart` | Start on boot support |
| `dialog` | Native file open/save dialogs |

### Managers

Three managers run inside the Tauri layer, each tracking state behind `Arc<Mutex<HashMap>>`:

| Manager | Responsibility |
|---------|---------------|
| **ServerManager** | Start/stop mock servers per project, port allocation, running status |
| **McpManager** | Start/stop MCP server, log access |
| **TunnelManager** | Detect/download tunnel binaries, start/stop tunnels per project |

### IPC Commands

All commands follow the same pattern: accept Tauri `State<>` for database and breadcrumb access, return `Result<T, String>`, and are wrapped in `track_command()` for breadcrumb collection.

| Category | Count | Key Commands |
|----------|-------|-------------|
| Projects | 9 | create, get, list, update, delete, restore, duplicate, archive |
| Endpoints | 8 | create, get, list, update, delete, restore, find_by_method_path |
| Requests | 6 | log, get, list, star, delete, delete_all |
| Recordings | 9 | log, get, count, delete, generate_mock, get_sessions, replay |
| Flows | 11 | create, get, list, update, delete, activate, deactivate, trigger, get_runs |
| Server | 5 | start, stop, is_running, check_port, find_available_port |
| Environments | 7 | create, get, list, update, set_active, delete, duplicate |
| Settings | 4 | get, update, set_start_on_boot, get_status |
| Tunnel | 6 | detect_binaries, start, stop, get_status, is_downloaded, download |
| Import | 9 | openapi, postman, curl, json, archive, parse_for_preview, registry |
| Export | 6 | openapi, preview, archive, docker, read_file, write_file |
| MCP | 6 | start, stop, get_status, get_logs, clear_logs, is_running |
| TLS | 3 | get_status, generate, get_trust_instructions |
| License | 6 | get_info, get_machine_id, activate_key, activate_email, clear, check |
| Updater | 3 | check, download, install |
| Errors | 6 | list, get_content, delete, delete_all, mark_submitted, report_js_error |
| Contract | 6 | validate_request, validate_endpoint, get_status, set_spec, import_from_url, check_drift |

### Graceful Shutdown

On application exit:

```
Stop all running mock servers (signal each ServerHandle)
    ↓
Stop all tunnel processes (kill cloudflared/ngrok)
    ↓
Stop MCP server
    ↓
Reset all is_running flags in database
    ↓
Close database connections
```

### Window Configuration

| Setting | Value |
|---------|-------|
| Default size | 1024 x 700 |
| Minimum size | 850 x 500 |
| Decorations | false (custom chrome) |
| Background | `#0f172a` |
| Deep link scheme | `apidevstudio://` |

### Content Security Policy

```
default-src 'self'
script-src 'self'
style-src 'self' 'unsafe-inline'
img-src 'self' data: https:
connect-src 'self' https://api.apidevstudio.com https://*.stripe.com
font-src 'self' data:
frame-src *.stripe.com
```

---

## CLI Application

The CLI binary (`apidev`) provides terminal access to the same core capabilities. It uses Clap for argument parsing and reuses `apidevstudio-core` directly.

### Top-Level Commands

```
apidev serve <path-or-project>     Start a mock server
apidev stop <project>              Stop a running server
apidev status [project]            Show server status
apidev project <subcommand>        Project CRUD
apidev endpoint <subcommand>       Endpoint CRUD
apidev import <format>             Import specs
apidev export <format>             Export specs/archives
apidev mcp                         Start MCP server
apidev environment <subcommand>    Environment management
apidev request <subcommand>        Request history
apidev recording <subcommand>      Recording management
apidev flow <subcommand>           Flow management
apidev contract <subcommand>       Contract validation
apidev tunnel <subcommand>         Tunnel management
apidev tls <subcommand>            Certificate management
apidev license <subcommand>        License activation
apidev init [path]                 Initialize a new project directory
```

### Serve Command — Two Modes

| Mode | Flag | Source | Hot-Reload |
|------|------|--------|------------|
| JSON (default) | — | `project.json` + `endpoints.json` from directory | Yes (with `--watch`) |
| Database | `--project` | Looks up project by name/ID in SQLite | No |

Ctrl+C triggers graceful shutdown via signal handler.

---

## Licensing

### Two Tiers

| Capability | Free | Pro |
|------------|------|-----|
| Projects | 3 max | Unlimited |
| Endpoints per project | 10 max | Unlimited |
| Request history | 500 max | Unlimited |
| Flows | No | Yes |
| Environments | No | Yes |
| Contract validation | No | Yes |
| Tunnels | No | Yes |
| Multiple windows | No | Yes |

### Enforcement

License checks happen at the command level. Before creating a project, endpoint, or activating a pro-gated feature, the command checks `license_status` from `app_settings`. If the limit is exceeded or the feature requires Pro, the command returns an error string.

### Machine ID

A unique UUID v4 is generated on first run, stored in `app_settings.machine_id`, and used for license activation (one license per machine).

### Activation

License activation calls `https://api.apidevstudio.com` with the license key or email plus the machine ID. The response confirms the status, which is persisted in `app_settings`.

---

## Settings

Singleton row in `app_settings` (enforced by `CHECK (id = 1)`).

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `theme` | String | `dark` | `dark`, `light`, or `system` |
| `default_port` | u16 | 3001 | Default server port for new projects |
| `close_to_tray` | bool | false | Minimize to tray instead of quitting |
| `minimize_on_start` | bool | false | Start minimized |
| `scrollbar_always_visible` | bool | false | Always show scrollbars |
| `confirm_before_delete` | bool | true | Show delete confirmation dialogs |
| `animations_enabled` | bool | true | Enable UI animations |
| `check_updates_on_launch` | bool | true | Check for updates on startup |
| `auto_download_updates` | bool | true | Download updates automatically |
| `auto_install_updates` | bool | false | Install without asking |
| `start_on_boot` | bool | false | Launch on system startup |
| `mcp_port` | u16 | 3100 | MCP server port |
| `mcp_auto_start` | bool | false | Start MCP server on app launch |
| `mcp_logging_mode` | String | `rolling` | `off`, `rolling`, or `persist` |
| `developer_mode` | bool | false | Verbose logging and diagnostics |
| `error_reporting_enabled` | bool | true | Opt-in crash reporting |

---

## Constants & Limits

| Constant | Value | Description |
|----------|-------|-------------|
| Port minimum | 1024 | Non-privileged range start |
| Port maximum | 65535 | TCP port limit |
| Default port | 3001 | Mock server default |
| Default MCP port | 3100 | MCP server default |
| Max requests per project | 500 | Auto-cleanup threshold |
| Max recordings per endpoint | 50 | Recording limit |
| Request body limit | 10 MiB | Axum body size cap |
| Default webhook timeout | 30,000 ms | Outbound forward timeout |
| Max proxy redirects | 10 | SSRF-validated per hop |
| Breadcrumb buffer | 1,000 | Error reporting event trail |
| MCP log buffer | 10,000 | Rolling log entry limit |
| Port search range | +100 | From requested port when finding alternatives |

---

## Auto-Update

On launch, the app checks `https://github.com/jpeggdev/api-dev-studio/releases/latest/download/update.json` for new versions. Updates are signature-verified with a public key. Users can download in the background and install on restart. The behavior is controlled by three settings: `check_updates_on_launch`, `auto_download_updates`, and `auto_install_updates`.
