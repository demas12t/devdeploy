# DevDeploy — Automated Multi-Stage Docker & CI/CD Pipeline Hub

![Node.js](https://img.shields.io/badge/Node.js-20%20LTS-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20Alpine-4169E1?logo=postgresql&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker%20Compose-Multi--Container-2496ED?logo=docker&logoColor=white)
![Milestone](https://img.shields.io/badge/SkillMe%20Internship-Week%202%20Complete-10b981)

A containerized DevOps notes API & interactive control hub built step-by-step during the **SkillMe 4-Week DevOps Internship** by **El Adj Malick Adrien Sosthène DIOUF**.

---

## 4-Week Roadmap

| Week | Milestone | Status |
| :--- | :--- | :--- |
| **Week 1** | **Git Basics & Your First Dockerfile** — Modular Express API (`/`, `/notes`, `/health`), interactive dashboard, Alpine Dockerfile, non-root execution, structured logs | **Done** |
| **Week 2** | **App + Database with Docker Compose** — PostgreSQL 16 persistence, `POST /notes` & `DELETE /notes/:id`, named volume (`postgres_data`), `.env` secrets hygiene, DB `healthcheck` + startup retry resilience | **Done** |
| **Week 3** | **Automated Tests & CI with GitHub Actions** — Automated test suite, ESLint, GitHub Actions workflow, multi-stage Dockerfile | Planned |
| **Week 4** | **Auto-Deploy to the Cloud & Health Checks** — Continuous Deployment to Render, DB-aware `/health` probe, production request monitoring | Planned |

---

## Multi-Container Architecture (Week 2)

```text
                         ┌────────────────────────────────────────────────┐
                         │         Docker Bridge Network (devdeploy-net)  │
                         │                                                │
  Browser / curl ──:8000─┼─► [ app ]  Express 4 + Node 20 Alpine          │
                         │      │      (non-root USER node, retry logic)  │
                         │      │                                         │
                         │      └── postgresql://...@db:5432/devdeploy ──►│
                         │                                                │
                         │   [ db ]   PostgreSQL 16 Alpine                │
                         │      │      (pg_isready HEALTHCHECK)           │
                         │      └──► Named Volume: devdeploy_postgres_data│
                         └────────────────────────────────────────────────┘
```

### Services in `docker-compose.yml`

| Service | Image / Build | Purpose | Persistence & Reliability |
| :--- | :--- | :--- | :--- |
| **`app`** | Built from `./Dockerfile` (`node:20-alpine`) | Runs the DevDeploy Express API & interactive Hub on `0.0.0.0:8000`, connecting to Postgres via `DATABASE_URL` | Waits for `db` (`depends_on: condition: service_healthy`), retries DB connection up to 10 times on startup, auto-creates the `notes` table, and handles `SIGTERM` gracefully |
| **`db`** | `postgres:16-alpine` | Dedicated PostgreSQL 16 relational database reachable internally at hostname `db:5432` | Mounts named volume `postgres_data` to `/var/lib/postgresql/data` so notes survive `docker compose down` & `up`; exposes native `pg_isready` healthcheck |

---

## Quick Start with Docker Compose (Recommended)

### 1. Clone the repository

```bash
git clone https://github.com/demas12t/devdeploy.git
cd devdeploy
```

### 2. Configure local environment secrets

Copy `.env.example` to `.env` and customize `POSTGRES_PASSWORD`:

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

> **Security note:** `.env` is listed in `.gitignore` and must **never** be committed to Git. Only `.env.example` with safe placeholder values is tracked.

### 3. Build and launch the full stack (`app` + `db`)

```bash
docker compose up --build
```

*(Add `-d` to run in detached background mode: `docker compose up --build -d`.)*

### 4. Test the live application & database persistence

Open in your browser:
- **Interactive Dashboard Hub**: [http://localhost:8000/](http://localhost:8000/) *(create/filter/delete persistent notes + inspect live API responses)*
- **Notes API**: [http://localhost:8000/notes](http://localhost:8000/notes)
- **Database-Aware Health Check**: [http://localhost:8000/health](http://localhost:8000/health)

Create a note via `curl` and verify it persists across full restarts:

```bash
# 1. Create a new note in PostgreSQL
curl -s -X POST http://localhost:8000/notes \
  -H "Content-Type: application/json" \
  -d '{"title":"Persistence Proof","content":"Saved in PostgreSQL via Docker Compose!","category":"compose","tags":["volumes","postgres"]}'

# 2. Verify it is returned by GET /notes
curl -s http://localhost:8000/notes

# 3. Stop & remove containers (keeps named volume intact)
docker compose down

# 4. Bring the stack back up
docker compose up -d

# 5. Confirm your note survived the restart!
curl -s http://localhost:8000/notes
```

### 5. Inspect logs & container health

```bash
docker compose ps
docker compose logs -f app
docker compose logs db
```

### 6. Stop the stack (and optional data wipe)

```bash
# Stop and remove containers while KEEPING your PostgreSQL data volume
docker compose down

# WARNING: deletes the named volume and permanently wipes all PostgreSQL data
docker compose down -v
```

---

## Running Standalone (Single Container or Local Node.js)

### Single Docker container (in-memory fallback)

```bash
docker build -t devdeploy .
docker run -d --name devdeploy-app -p 8000:8000 devdeploy
```

### Local Node.js (Prerequisites: Node.js 20+)

```bash
npm install
npm start
```

When `DATABASE_URL` is unset, the app automatically falls back to its in-memory store so local runs and unit tests work out of the box.

---

## API Reference

| Method | Route | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Welcome hub (HTML Dashboard for browsers, JSON for API clients / `?format=json`) | `200` |
| `GET` | `/notes` | List notes from PostgreSQL (supports `?category=`, `?tag=`, `?q=`) | `200` |
| `POST` | `/notes` | Create and persist a new note (`{ title?, content, category?, tags? }`) | `201`, `400` |
| `GET` | `/notes/:id` | Retrieve a single note by numeric ID | `200`, `404` |
| `DELETE` | `/notes/:id` | Delete a note by numeric ID | `200`, `404` |
| `GET` | `/health` | Service & PostgreSQL liveness probe (`{"status": "ok", "database": {...}}`) | `200`, `503` |

---

## Project Structure

```text
devdeploy/
├── Dockerfile               # Alpine production image (non-root + HEALTHCHECK)
├── docker-compose.yml       # Multi-container orchestration (app + postgres:16-alpine)
├── .dockerignore            # Keeps Docker build context lean
├── .env.example             # Safe environment template (tracked in Git)
├── .gitignore               # Excludes .env secrets, node_modules, logs
├── package.json
├── package-lock.json
├── README.md
└── src/
    ├── app.js               # Express app factory (testable without side effects)
    ├── server.js            # Startup DB retry bootstrap + graceful SIGTERM shutdown
    ├── config/env.js        # Environment variable configuration
    ├── db/pool.js           # PostgreSQL pool, retry loop, schema init & health probe
    ├── data/notesStore.js   # Async PostgreSQL repository (with in-memory fallback)
    ├── middleware/
    │   ├── requestLogger.js   # JSON stdout request logs + X-Request-Id
    │   ├── securityHeaders.js # Baseline HTTP security headers
    │   └── errorHandler.js    # Structured 400 / 404 / 500 JSON responses
    ├── routes/
    │   ├── index.js         # GET / (Dashboard HTML or JSON welcome)
    │   ├── notes.js         # GET/POST /notes & GET/DELETE /notes/:id
    │   └── health.js        # GET /health (app + live PostgreSQL ping)
    └── public/              # Interactive DevDeploy Control Hub UI
```

---

## Author

**El Adj Malick Adrien Sosthène DIOUF**  
DevOps Intern · SkillMe Internship Program
