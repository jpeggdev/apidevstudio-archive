<div align="center">

# 🔌 API Dev Studio

**Mock APIs • Catch Webhooks • Proxy Requests**

A privacy-first desktop application for API development, built with Rust and Tauri.

[![Tests](https://img.shields.io/badge/tests-655%20passing-brightgreen)](https://github.com/jpeggdev/api-dev-studio)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)]()
[![Rust](https://img.shields.io/badge/built%20with-Rust%20%2B%20Tauri-orange)]()
[![Discord](https://img.shields.io/discord/DISCORD_ID?label=Discord&logo=discord)](https://discord.gg/apidevstudio)

[Website](https://apidevstudio.com) • [Download](https://apidevstudio.com/download) • [Documentation](https://apidevstudio.com/docs) • [Discord](https://discord.gg/apidevstudio)

<img src="docs/screenshots/hero.png" alt="API Dev Studio Screenshot" width="800">

</div>

---

## ✨ Features

### 🎭 Mock Server
Create mock API endpoints in seconds. Define responses with JSON, set status codes, add delays, and use dynamic templates with request data.

### 🎣 Webhook Catcher
Catch and inspect incoming webhooks locally — no tunnels required. See headers, body, and timing for every request.

### 📡 Request Proxy
Proxy requests to any backend. Inspect, modify, and replay traffic in real time.

### 📹 Recording Mode *(Unique)*
**Record real API traffic and automatically generate mocks from it.** Point your app at the proxy, use it normally, and API Dev Studio captures every request/response pair as a reusable mock. No other tool does this.

### 🌐 Public API Registry
Browse 100+ popular APIs across 13 categories at [apidevstudio.com/apis](https://apidevstudio.com/apis). One-click import into the desktop app via deep-link — instantly scaffold endpoints for Stripe, GitHub, OpenAI, Twilio, and more.

### 📋 OpenAPI Import/Export
Import existing OpenAPI 3.0+ specs to generate mock endpoints automatically. Export your mocks back as valid OpenAPI specs to share with your team.

### 🎯 Conditional Responses
Define multiple response variations per endpoint with condition-based routing. Return different responses based on query params, headers, or request body values.

### 📝 Dynamic Response Templates
Use Handlebars-style template variables (`{{uuid}}`, `{{name}}`, `{{email}}`, `{{address}}`, etc.) powered by Faker data generation. Every mock response can return realistic, dynamic data.

### 💻 Code Snippet Generation
Generate ready-to-use code snippets for any endpoint — curl, fetch, axios, and Python requests. Copy and paste directly into your project.

### 🔑 Environment Variables
Manage variables per project or globally. Switch between environments (dev, staging, production) with one click. Import from `.env` files or Postman exports. Variables auto-substitute into request URLs, headers, and bodies.

### ⌨️ Command Palette
Navigate projects, endpoints, and actions instantly with `Ctrl+K`. Fast fuzzy search across your entire workspace.

### ↩️ Undo/Redo
Full undo/redo support for project, endpoint, and request operations with a 50-entry history stack.

### 🔐 HTTPS / TLS
Auto-generate self-signed certificates for localhost HTTPS. Trust instructions provided per OS for browser-warning-free local development.

### 🌍 Cloudflare Tunnels
Expose your local mock server to the internet with one click via Cloudflare Tunnel or ngrok. Share webhooks and mocks with teammates without deploying anything.

### 🤖 MCP Integration
18 AI-powered tools via Model Context Protocol. Let your AI assistant create mocks, inspect webhooks, and manage your API environment.

### 🖥️ CLI
Standalone command-line interface (`apidev`) for headless mock servers, CI/CD pipelines, and scripted workflows.

### 🔄 Auto-Updater
Desktop app checks for updates automatically and installs them with one click. Always stay on the latest version.

### 🔒 Privacy-First
Everything runs locally. No cloud. No accounts. No telemetry. Your API data never leaves your machine.

### 🦀 Built with Rust
Powered by Rust + Axum on the backend, React on the frontend, packaged with Tauri. Fast, lightweight, and memory-efficient — not another Electron app.

---

## 📦 Installation

### Download
Get the latest release for your platform:

| Platform | Download |
|----------|----------|
| Windows (.msi) | [Download](https://apidevstudio.com/download) |
| macOS (.dmg) | [Download](https://apidevstudio.com/download) |
| Linux (.AppImage, .deb) | [Download](https://apidevstudio.com/download) |

### Build from Source

```bash
# Prerequisites: Rust, Node.js 18+, Bun
git clone https://github.com/jpeggdev/api-dev-studio.git
cd api-dev-studio/desktop
bun install
bun run tauri:dev
```

---

## 🚀 Quick Start

1. **Create a project** — Organize your mocks by project (e.g., "Payment API", "User Service")
2. **Add an endpoint** — Define a path like `/api/users`, set the method, status code, and response body
3. **Start the mock server** — One click. Your mock API is live at `localhost:PORT`
4. **Point your app at it** — Replace your API base URL with the mock server address
5. **Iterate** — Change responses instantly, no restart needed

### Recording Mode (the killer feature)
1. Start the proxy in recording mode
2. Point your frontend at the proxy
3. Use your app normally — every API call is captured
4. Stop recording — all captured traffic is saved as mock endpoints
5. Switch to mock mode — your recorded responses replay automatically

---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Rust + Axum |
| Frontend | React 19 + TypeScript |
| Desktop | Tauri v2 |
| CLI | Rust + Clap |
| Database | SQLite (local) |
| Tests | 655 tests (Rust + React) |

---

## 📊 Free vs Pro

| Feature | Free | Pro ($49) | Pro+ ($8/mo) |
|---------|------|-----------|---------------|
| Projects | 3 | Unlimited | Unlimited |
| Endpoints/project | 10 | Unlimited | Unlimited |
| Request history | 500 | Unlimited | Unlimited |
| Mock server | ✅ | ✅ | ✅ |
| Webhook catcher | ✅ | ✅ | ✅ |
| Proxy + recording | ✅ | ✅ | ✅ |
| Command palette | ✅ | ✅ | ✅ |
| Undo/Redo | ✅ | ✅ | ✅ |
| Code snippets | ✅ | ✅ | ✅ |
| API Registry import | ❌ | ✅ | ✅ |
| OpenAPI import/export | ❌ | ✅ | ✅ |
| Conditional responses | ❌ | ✅ | ✅ |
| MCP Integration | ❌ | ✅ | ✅ |
| HTTPS / TLS | ❌ | ✅ | ✅ |
| Tunneling | ❌ | ✅ | ✅ |
| CI/CD + CLI | ❌ | ❌ | ✅ |

---

## 🤝 Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Development Setup
```bash
# Clone the repo
git clone https://github.com/jpeggdev/api-dev-studio.git
cd api-dev-studio/desktop

# Install dependencies
bun install

# Run in development mode
bun run tauri:dev

# Run tests
bun run test:all   # Frontend + Rust tests
```

---

## 📝 License

MIT License — see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgments

Built solo by [Jeff Pegg](https://x.com/jpegg_dev) with 29 years of love for developer tools.

If API Dev Studio saves you time, consider [buying Pro](https://apidevstudio.com) or starring the repo ⭐