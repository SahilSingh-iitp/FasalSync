# Setup guide

## Requirements
- Git
- Docker Desktop (recommended)
- VS Code
- Optional for manual setup: Node.js 20+, Python 3.12+, PostgreSQL 16+

## Docker setup
1. At repository root copy `.env.example` to `.env`.
2. Change local passwords if desired. To enable the Gemini onboarding assistant, set `GEMINI_API_KEY` in `.env`; `GEMINI_MODEL` can select another supported model. Leave the key blank to use the safe fallback. Never put the key in a `VITE_` variable.
3. For password reset emails, configure `APP_URL` and `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`. With no SMTP in local development, the forgot-password page provides a local-only reset link. Do not expose SMTP credentials to the frontend.
4. Run `docker compose up --build`.
5. Open web `http://localhost:5173` and backend health `http://localhost:4000/health`. Sign in as a farmer or buyer to use the floating FasalSync AI assistant. The AI service is internal to Docker; use authenticated backend routes for matching and assistant requests.

To run the isolated PostgreSQL workflow tests, use `docker compose --profile test up --build --abort-on-container-exit --exit-code-from integration-tests integration-tests`. This uses a temporary test database and does not connect to the normal development database.

The initial SQL migration is mounted into the Postgres initialization directory and runs only when the database volume is first created. If you change the first migration during local development, reset the local volume with `docker compose down -v` (this deletes local database data).

## Manual setup
Run the SQL migration in your PostgreSQL database, then start each app using its folder README or root README commands. Create `.env` files from each `.env.example`.

## Common issues
- Port already in use: stop the process using 4000, 5173 or 5432.
- DB connection refused: wait for PostgreSQL health check; verify credentials.
- Browser CORS error: check `CORS_ORIGIN`.
- API returns 401: register/login and send `Authorization: Bearer <token>`.
- Assistant reports a temporary fallback: check that `GEMINI_API_KEY` is set in the root `.env`, then rebuild/restart with `docker compose up --build ai-ml server web`.
