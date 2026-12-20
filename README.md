# DevDeploy — Automated Multi-Stage Docker & CI/CD Pipeline Hub

![Node.js](https://img.shields.io/badge/Node.js-20%20LTS-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Alpine%20Linux-2496ED?logo=docker&logoColor=white)
![Milestone](https://img.shields.io/badge/SkillMe%20Internship-Week%201%20Complete-10b981)

A containerized DevOps notes API & interactive control hub built step-by-step during the **SkillMe 4-Week DevOps Internship** by **El Adj Malick Adrien Sosthène DIOUF**.

---

## 4-Week Roadmap

| Week | Milestone | Status |
| :--- | :--- | :--- |
| **Week 1** | **Git Basics & Your First Dockerfile** — Modular Express API (`/`, `/notes`, `/health`), interactive dashboard, Alpine Dockerfile, non-root execution, structured logs | **Done** |
| **Week 2** | **App + Database with Docker Compose** — PostgreSQL persistence, `POST /notes`, named volumes, `.env` secrets management, startup retry logic | Planned |
| **Week 3** | **Automated Tests & CI with GitHub Actions** — Automated test suite, ESLint, GitHub Actions workflow, multi-stage Dockerfile | Planned |
| **Week 4** | **Auto-Deploy to the Cloud & Health Checks** — Continuous Deployment to Render, DB-aware `/health` probe, production request monitoring | Planned |

---

## Architecture & Key Features (Week 1)

- **Clean Layered Structure** (`src/config`, `src/data`, `src/middleware`, `src/routes`, `src/public`) designed so Week 2 PostgreSQL and Week 3 automated tests plug in with minimal refactoring.
- **Content Negotiation on `GET /`**:
  - Opening `http://localhost:8000/` in a **browser** serves the interactive **DevDeploy Control Hub** dashboard (live `/health` telemetry, searchable/filterable notes explorer, and live API inspector).
  - Requesting `/` from **`curl` / API clients** (or visiting `/?format=json`) returns a structured JSON welcome payload.
- **Structured JSON Request Logging** to `stdout` with unique `X-Request-Id` tracing headers and millisecond latency — ready for `docker logs` and log aggregators.
- **Production Container Hardening**:
  - Built on **`node:20-alpine`** (Stretch Goal).
  - Optimal Docker layer caching (`package*.json` + `npm ci --omit=dev` copied and installed before application source).
  - Runs as unprivileged **`USER node`** (non-root).
  - Built-in Docker **`HEALTHCHECK`** probing `/health` without extra binary bloat.
  - Graceful `SIGTERM` / `SIGINT` shutdown for instant, clean container stops.

```text
devdeploy/
├── Dockerfile               # Alpine production image (non-root + HEALTHCHECK)
├── .dockerignore            # Keeps build context lean (~76 KB)
├── .gitignore               # Protects node_modules, .env secrets, logs
├── package.json
├── package-lock.json
├── README.md
└── src/
    ├── app.js               # Express app factory (testable without side effects)
    ├── server.js            # 0.0.0.0:8000 HTTP bootstrap + graceful shutdown
    ├── config/env.js        # Centralized runtime configuration
    ├── data/notesStore.js   # In-memory notes repository (swappable for Postgres)
    ├── middleware/
    │   ├── requestLogger.js   # JSON stdout request logs + X-Request-Id
    │   ├── securityHeaders.js # Baseline HTTP security headers
    │   └── errorHandler.js    # Structured 404 & 500 JSON responses
    ├── routes/
    │   ├── index.js         # GET / (Dashboard HTML or JSON welcome)
    │   ├── notes.js         # GET /notes (?category=, ?tag=, ?q=) & GET /notes/:id
    │   └── health.js        # GET /health ({"status": "ok", ...})
    └── public/              # Interactive DevDeploy Hub UI (HTML / CSS / JS)
```

---

## Quick Start with Docker (Recommended)

### 1. Clone the repository

```bash
git clone https://github.com/<YOUR_GITHUB_USERNAME>/devdeploy.git
cd devdeploy
```

### 2. Build the Docker image

```bash
docker build -t devdeploy .
```

### 3. Run the container

```bash
docker run -d --name devdeploy-app -p 8000:8000 devdeploy
```

*(Or run in the foreground with `docker run --rm -p 8000:8000 devdeploy`.)*

### 4. Verify the running application

Open in your browser:
- **Dashboard Hub**: [http://localhost:8000/](http://localhost:8000/)
- **Welcome JSON**: [http://localhost:8000/?format=json](http://localhost:8000/?format=json)
- **Notes API**: [http://localhost:8000/notes](http://localhost:8000/notes)
- **Health Check**: [http://localhost:8000/health](http://localhost:8000/health)

Or test via `curl`:

```bash
curl -s http://localhost:8000/
curl -s http://localhost:8000/notes
curl -s "http://localhost:8000/notes?category=docker"
curl -s http://localhost:8000/health
```

### 5. Inspect container logs & health status

```bash
docker logs -f devdeploy-app
docker ps --filter "name=devdeploy-app"
```

### 6. Stop and remove the container

```bash
docker stop devdeploy-app && docker rm devdeploy-app
```

---

## Running Locally (Without Docker)

**Prerequisites:** Node.js 20+

```bash
npm install
npm start
```

The server listens on `http://0.0.0.0:8000` by default (configurable via `PORT` and `HOST` environment variables).

---

## API Reference

| Method | Route | Description | Example Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Welcome message (HTML Dashboard for browsers, JSON for API clients / `?format=json`) | `{"app":"DevDeploy","message":"Welcome to DevDeploy..."}` |
| `GET` | `/notes` | Returns all in-memory notes. Supports `?category=`, `?tag=`, and `?q=` filters | `{"storage":"in-memory","count":6,"notes":[...]}` |
| `GET` | `/notes/:id` | Returns a single note by ID (`404` if not found) | `{"note":{"id":1,"title":"..."}}` |
| `GET` | `/health` | Service liveness probe & runtime memory/uptime telemetry | `{"status":"ok","service":"devdeploy",...}` |

---

## Stretch Goal — Alpine Image Size Comparison

Using `node:20-alpine` with `npm ci --omit=dev` and `.dockerignore` keeps the container image drastically smaller than the full Debian-based Node image:

| Image | Content Size (Compressed) | Disk Footprint (`docker images`) | Notes |
| :--- | :--- | :--- | :--- |
| `node:20` *(standard Debian reference)* | ~375 MB | ~1.10 GB | Full OS packages & build toolchain |
| `node:20-alpine` *(base image)* | **48.8 MB** | **194 MB** | Minimal Alpine Linux base |
| `devdeploy:latest` *(this project)* | **49.1 MB** | **199 MB** | Only **+0.3 MB** compressed / **+5 MB** on disk over base Alpine |

Verify locally at any time with:

```bash
docker images devdeploy
```

---

## Author

**El Adj Malick Adrien Sosthène DIOUF**  
DevOps Intern · SkillMe Internship Program
