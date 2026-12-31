# Digital Twin

[![CI](https://github.com/Excelsior-Technologies-Community/Digital-Twin/actions/workflows/ci.yml/badge.svg)](https://github.com/Excelsior-Technologies-Community/Digital-Twin/actions/workflows/ci.yml)
[![CD](https://github.com/Excelsior-Technologies-Community/Digital-Twin/actions/workflows/cd.yml/badge.svg)](https://github.com/Excelsior-Technologies-Community/Digital-Twin/actions/workflows/cd.yml)

Full-stack AI Digital Twin platform built with React, Vite, Express 5, MySQL 8.4 (Sequelize), Google Gemini tool calling, and a stateless Streamable HTTP Model Context Protocol (MCP) server.

## Docker Setup

### Prerequisites

- Docker Desktop (with Docker Compose)

### Quick Start

1. Copy `.env.docker.example` to `.env.docker` and replace the placeholder values with your own secrets and API keys:

   ```bash
   cp .env.docker.example .env.docker
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.docker.example .env.docker
   ```

2. Build and start the full stack (`mysql:8.4`, `backend`, and `frontend`):

   ```bash
   docker compose --env-file .env.docker up -d --build
   ```

3. Stop the stack when finished:

   ```bash
   docker compose --env-file .env.docker down
   ```

### Service Endpoints

- **Frontend (Nginx reverse proxy):** `http://localhost:3000`
- **Backend Health Check:** `http://localhost:3000/api/health` (or `http://localhost:5000/api/health`)
- **MCP Server (Streamable HTTP):** `http://localhost:3000/mcp` (or `http://localhost:5000/mcp`)
- **A2A Agent Card Discovery:** `http://localhost:3000/.well-known/agent-card.json` (and `/.well-known/jwks.json`)
- **Voice WebSocket Gateway:** `ws://localhost:3000/ws/voice/:slug` (readiness: `GET /api/twins/:slug/voice-status`)

Uploaded avatars persist in the `backend_uploads` Docker volume and database state persists in the `mysql_data` volume.

## A2A (Agent-to-Agent) Protocol

Digital Twin implements the **A2A v0.3.0** protocol so external recruiter agents and orchestrators can cryptographically discover candidates, verify credentials, stream screening interviews, and evaluate structured role fit:

- **Cryptographic Trust:** Platform and per-twin Agent Cards are canonicalized and signed with detached **ES256 JWS** signatures (`signatures[0]`), verifiable via the published EC P-256 public key at `/.well-known/jwks.json`.
- **Transport & Streaming:** Stateless **JSON-RPC 2.0** (`message/send`, `message/stream`, `tasks/get`, `tasks/cancel`) with progressive **Server-Sent Events (SSE)** (`submitted` → `working` → `artifact-update` → `completed`).
- **Persistence & Guardrails:** Tasks persist in MySQL (`A2ATasks`) with cross-slug isolation, PII redaction, XML prompt fencing, `a2aRpcLimiter` (`30 req / 5 min / IP`), and a shared `120 req / 24h` per-twin quota across `TwinConversation` and `A2ATask`.
- **Dual-Mode Routing:** Works transparently through both Docker Nginx (`http://localhost:3000`) and local Vite dev (`http://localhost:5173` proxy) using relative root paths (`/.well-known/*` and `/a2a/*`).

### A2A Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/.well-known/agent-card.json` | Signed platform directory Agent Card (alias: `/.well-known/agent.json`) |
| `GET` | `/.well-known/jwks.json` | Public EC P-256 JWK Set for detached ES256 verification |
| `GET` | `/a2a/:slug/.well-known/agent-card.json` | Per-twin PII-free signed Agent Card (`technical-interview`, `role-fit-evaluation`, `credential-verification`) |
| `POST` | `/a2a` | Platform discovery JSON-RPC 2.0 (`discover-candidates`, `message/send`, `message/stream`) |
| `POST` | `/a2a/:slug` | Per-twin JSON-RPC 2.0 (`message/send`, `message/stream` SSE, `tasks/get`, `tasks/cancel`) |
| `GET` | `/api/twins/:slug/a2a-tasks` | Authenticated owner / `x-edit-token` feed returning the latest 25 persisted A2A tasks |

### Built-In Frontend A2A Tools

- **A2A Card Inspector (`AgentCardModal`):** Fetches the signed Agent Card and live JWKS, verifies the detached ES256 signature directly in the browser via Web Crypto (`crypto.subtle`), lists skills and copyable endpoints, and exposes raw signed JSON.
- **Live Recruiter Agent Simulator (`RecruiterAgentSimulatorModal`):** Split-screen simulator (tabbed on mobile) with 3 role presets that runs a real multi-turn handshake (`discover` → `verify ES256` → `credential-verification` → streamed `technical-interview` → streamed `role-fit-evaluation` scorecard → `tasks/get` persistence verification) alongside a copyable JSON-RPC/SSE wire log.
- **Owner A2A Agent Activity Panel (`A2AActivityPanel`):** Embedded inside the Digital Twin Command Center to monitor external agent invocations, task states, latency, fit scores, and expandable artifact outputs.

### Optional A2A Environment Variables

- `A2A_PUBLIC_BASE_URL` — Explicit public origin advertised in Agent Cards (`url` and `jwksUri`); defaults dynamically to the incoming request host.
- `A2A_SIGNING_KEY_ID` — Custom `kid` for the ES256 JWK; defaults to a SHA-256 thumbprint prefix (`dt-a2a-...`).
- `A2A_SIGNING_PRIVATE_KEY` — Persistent PEM-encoded EC P-256 private key (supports escaped `\n`); generates an ephemeral P-256 key pair when unset.
- `COOKIE_SECURE` — Override cookie `Secure` flag (`true`/`false`); defaults to secure in production HTTPS while supporting plain HTTP local Docker testing.

### Quick cURL Example

```bash
curl -sS "http://localhost:3000/a2a/aniket-desai-09b2d4/.well-known/agent-card.json"

curl -sS -X POST "http://localhost:3000/a2a/aniket-desai-09b2d4" \
  -H "Content-Type: application/json" \
  -H "A2A-Version: 0.3.0" \
  -d '{"jsonrpc":"2.0","id":"demo-1","method":"message/send","params":{"message":{"role":"user","parts":[{"kind":"text","text":"Verify candidate credentials and core skills."}]},"metadata":{"skillId":"credential-verification","callerAgentName":"CLI Probe"}}}'
```

## Real-Time Voice 3D Twin

Digital Twin supports live two-way voice interviews directly in the browser with an articulated waist-up 3D humanoid robot:

- **Audio & Transport Architecture:** Browser `AudioWorklet` captures 16 kHz mono PCM microphone audio and plays 24 kHz PCM responses gaplessly with instant barge-in interruption, streaming over the Express `ws` WebSocket gateway (`/ws/voice/:slug`) to Gemini Live native audio (`v1beta`).
- **3D Humanoid Stage:** Pure Three.js sculpted pearl-white and dark-titanium waist-up robot with a dot-matrix LED visor (`512x256` canvas), concentric vertical-bar audio waveform backdrop, and question-aware hand, head, and face gestures driven by live conversation transcripts and audio bands. Place an optional rigged `.glb` model at `Frontend/public/models/robot-twin.glb` to auto-load and animate it in place of the procedural rig (missing files return a clean HTTP `404` via Nginx).
- **Persistence & Guardrails:** Completed and interrupted voice Q&A turns are PII-redacted, XML-fence stripped, capped (`2000` chars question / `4000` chars response, max `30` turns per session), and persisted directly into `TwinConversations` (`<Visitor> (Voice)` or `Voice Recruiter`) so they appear automatically in the Recruiter Feed and count toward the shared `120 req / 24h` per-twin quota.

### Voice Endpoints

| Protocol / Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/twins/:slug/voice-status` | Returns `{ enabled, active, maxDurationSeconds, voiceName }` for a twin |
| `WS` | `/ws/voice/:slug` | Bidirectional real-time voice session (optional `?visitorName=...`, Origin-checked, IP rate-limited) |

### Optional Voice Environment Variables

- `GEMINI_LIVE_MODEL` — Primary Gemini Live native audio model override (defaults to `gemini-2.5-flash-native-audio-preview-12-2025` with fallback models).
- `VOICE_MAX_SESSION_SECONDS` — Maximum duration for a single voice session in seconds (default `300`, clamped `30`–`1800`, warns `30s` before end).

## CI/CD Pipeline

### CI (`.github/workflows/ci.yml`)

Runs automatically on `push` and `pull_request` targeting `main` (and supports manual `workflow_dispatch`) across three parallel jobs on `ubuntu-latest`:

- **`backend-check`:** Installs dependencies with `npm ci` on Node.js 22 and runs `node --check` across Backend `.js` files (excluding `node_modules`).
- **`frontend-build`:** Installs dependencies with `npm ci` on Node.js 22, runs `npm run lint`, and builds the production bundle with `npm run build` using placeholder `VITE_*` variables.
- **`docker-validate`:** Validates `docker-compose.yml` against `.env.docker.example` (`docker compose --env-file .env.docker.example config -q`) and test-builds both `Backend/Dockerfile` and `Frontend/Dockerfile` with `push: false` and GitHub Actions Buildx caching.

### CD (`.github/workflows/cd.yml`)

Runs automatically after the `CI` workflow succeeds on `main` (and supports manual `workflow_dispatch`). Two parallel jobs (`publish-backend` and `publish-frontend`) build and publish lowercase Docker images to GitHub Container Registry tagged with `latest` and the short commit SHA (`sha-<short>`):

- `ghcr.io/excelsior-technologies-community/digital-twin-backend`
- `ghcr.io/excelsior-technologies-community/digital-twin-frontend`

Frontend builds read optional GitHub Repository Variables (`VITE_API_BASE_URL`, `VITE_GOOGLE_CLIENT_ID`, and `VITE_SITE_URL`) with safe fallback defaults.

### Pulling Published Images

```bash
docker pull ghcr.io/excelsior-technologies-community/digital-twin-backend:latest
docker pull ghcr.io/excelsior-technologies-community/digital-twin-frontend:latest
```
