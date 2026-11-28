# FasalSync — Farmer-First Digital Agricultural Marketplace

A full-stack monorepo starter for connecting farmers with households and institutional buyers. It supports farmer-controlled produce listings, buyer-created demand requests, farmer offers, multi-farmer fulfilment, and explainable matching.

## Applications

| Folder | Technology | Responsibility |
|---|---|---|
| `apps/web` | React, Vite, JavaScript | Farmer, buyer and admin-facing web UI |
| `server` | Node.js, Express, PostgreSQL | Authentication, marketplace APIs, business rules and transactions |
| `ai-ml` | Python, FastAPI | Matching recommendations, listing assistant scaffold and demand analytics scaffold |
| `database` | PostgreSQL SQL | Schema, migrations and demo seed data |
| `docs` | Markdown | Setup, API, architecture, database and team guides |

## Quick start (Docker recommended)

1. Install Docker Desktop and Git.
2. Copy `.env.example` to `.env`.
3. Run:
   ```bash
   docker compose up --build
   ```
4. Open:
   - Web app: http://localhost:5173
   - Backend API health: http://localhost:4000/health
   - AI service health: http://localhost:8001/health
   - AI API docs: http://localhost:8001/docs

The web app has a demo-friendly landing/dashboard shell. Use the API documentation and `docs/API.md` to exercise the complete backend workflows.

## Local development without Docker

### 1. Database
Create a PostgreSQL database and run `database/migrations/001_initial_schema.sql`, then optionally run `database/seeds/001_demo_seed.sql`.

### 2. Backend
```bash
cd server
cp .env.example .env
npm install
npm run dev
```

### 3. AI/ML service
```bash
cd ai-ml
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```

### 4. Frontend
```bash
cd apps/web
npm install
npm run dev
```

## Team ownership

See [`docs/TEAM_WORK_ALLOCATION.md`](docs/TEAM_WORK_ALLOCATION.md). Each workstream has a clear folder owner, beginner-friendly first tasks and acceptance criteria. Team members should create feature branches and submit pull requests rather than editing `main`.

## Important scope and safety notes

- The demo identity header is for local development only. Production must use the JWT auth flow and enforce ownership on every protected operation.
- Payment, logistics, cloud image storage, SMS/email delivery, map-provider integration, formal farmer verification and Gemini/LLM integration are extension points, not live integrations.
- AI output is advisory. Farmers must review listing text. Matching never accepts offers or allocates quantities.
- Use PostgreSQL for concurrency testing. Do not rely on SQLite or in-memory logic for concurrent order allocation.
- Do not commit `.env`, secrets, real identity documents, phone numbers or private farmer data.

## Project status

This repository is a structured, runnable MVP foundation. It is not a production-ready marketplace and must undergo security review, load testing, migration review and real-user validation before public launch.
