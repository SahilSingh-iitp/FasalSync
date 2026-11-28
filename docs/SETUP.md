# Setup guide

## Requirements
- Git
- Docker Desktop (recommended)
- VS Code
- Optional for manual setup: Node.js 20+, Python 3.12+, PostgreSQL 16+

## Docker setup
1. At repository root copy `.env.example` to `.env`.
2. Change local passwords if desired.
3. Run `docker compose up --build`.
4. Open web `http://localhost:5173`, API `http://localhost:4000/health`, AI docs `http://localhost:8001/docs`.

The initial SQL migration is mounted into the Postgres initialization directory and runs only when the database volume is first created. If you change the first migration during local development, reset the local volume with `docker compose down -v` (this deletes local database data).

## Manual setup
Run the SQL migration in your PostgreSQL database, then start each app using its folder README or root README commands. Create `.env` files from each `.env.example`.

## Common issues
- Port already in use: stop the process using 4000, 5173, 5432 or 8001.
- DB connection refused: wait for PostgreSQL health check; verify credentials.
- Browser CORS error: check `CORS_ORIGIN`.
- API returns 401: register/login and send `Authorization: Bearer <token>`.
