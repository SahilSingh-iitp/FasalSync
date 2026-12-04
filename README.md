# FasalSync — Farmer-First Digital Agricultural Marketplace

A full-stack monorepo starter for connecting farmers with households and institutional buyers. It supports farmer-controlled produce listings, buyer-created demand requests, farmer offers, multi-farmer fulfilment, and explainable matching.

## Applications

| Folder | Technology | Responsibility |
|---|---|---|
| `apps/web` | React, Vite, JavaScript | Farmer, buyer and admin-facing web UI |
| `server` | Node.js, Express, PostgreSQL | Authentication, marketplace APIs, business rules and transactions |
| `ai-ml` | Python, FastAPI | Matching recommendations, Gemini-powered onboarding assistant and demand analytics scaffold |
| `database` | PostgreSQL SQL | Schema, migrations and demo seed data |
| `docs` | Markdown | Setup, API, architecture, database and team guides |

## Quick start (Docker recommended)

1. Install Docker Desktop and Git.
2. Copy `.env.example` to `.env`.
3. Optional: add a Gemini API key to `.env` as `GEMINI_API_KEY=...`. Without a key, the assistant shows a safe fallback and the rest of the marketplace continues to work.
4. Run:
   ```bash
   docker compose up --build
   ```
5. Open:
   - Web app: http://localhost:5173
   - Backend API health: http://localhost:4000/health
   - Matching recommendations are served through authenticated backend routes. The AI container is internal to Docker and is not published as a host port.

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
- Payment, logistics, cloud image storage, SMS/email delivery, map-provider integration and formal farmer verification are extension points, not live integrations. The onboarding assistant uses Gemini when `GEMINI_API_KEY` is configured.
- AI output is advisory. Farmers must review listing text. Matching never accepts offers or allocates quantities.
- Sign-in and registration offer public, rate-limited role guidance that cannot access accounts or submit data. Authenticated farmer and buyer accounts can also use the assistant to prepare profile, listing and demand previews; the user must review and explicitly confirm before the existing API saves or publishes anything. The Gemini key stays in the internal AI service and must never be added to frontend variables.
- Matching weights in `ai-ml/matching/config.py` are adjustable provisional product priorities, not scientifically validated. Product compatibility and quantity have the greatest initial weights; quality, price, and distance follow; delivery and saved preference signals are lower because the current database does not store those preferences. Missing signals are omitted and the remaining weights are renormalized.
- Use PostgreSQL for concurrency testing. Do not rely on SQLite or in-memory logic for concurrent order allocation.
- Do not commit `.env`, secrets, real identity documents, phone numbers or private farmer data.

## Project status

This repository is a structured, runnable MVP foundation. It is not a production-ready marketplace and must undergo security review, load testing, migration review and real-user validation before public launch.
