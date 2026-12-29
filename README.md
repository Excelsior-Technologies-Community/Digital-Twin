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

Uploaded avatars persist in the `backend_uploads` Docker volume and database state persists in the `mysql_data` volume.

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
