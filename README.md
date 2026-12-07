# PRALAY-X

**Disaster intelligence and early-warning platform — prototype / demonstration build**

PRALAY-X brings together disaster-related dashboards, mapping, incident records,
alerts, response coordination views, analytics, and report generation in a single
web application.

> **Operational safety notice:** This repository is a prototype/demo. Its seeded
> records, sample locations, risk indicators, AI-labelled features, and service
> health indicators are not verified live emergency data or official warnings.
> Do not use this build to make real emergency, evacuation, medical, or public
> safety decisions. Any real-world deployment requires authoritative data
> integrations, independent validation, security review, operational governance,
> and approval by competent authorities.

## Repository layout

- `frontend/` — React 19, TypeScript, Vite
- `backend/` — FastAPI, SQLAlchemy, SQLite for local development; PostgreSQL URL
  support for hosted deployments

## Local development (Windows PowerShell)

### Backend

```powershell
cd backend
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
$env:PRALAY_FRONTEND_ORIGINS="http://localhost:5174,http://127.0.0.1:5174"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Backend health check: `http://127.0.0.1:8001/api/v1/health`
API docs: `http://127.0.0.1:8001/docs`

### Frontend

In a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm install --legacy-peer-deps
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Open `http://localhost:5174`.

If `frontend/.env` already exists, ensure `VITE_API_URL` is set to
`http://127.0.0.1:8001/api/v1` for this local setup.

## Hosting preparation

- Frontend target: Vercel; project root `frontend`, build command `npm run build`,
  output directory `dist`. Set `VITE_API_URL` to the HTTPS Render API URL.
- Backend target: Render; service root `backend`, build command
  `pip install -r requirements.txt`, start command
  `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- Database: set `DATABASE_URL` on Render to the Render PostgreSQL connection
  string. The backend normalizes Render-style `postgres://` URLs to the psycopg
  SQLAlchemy dialect. Local development defaults to SQLite.
- CORS: set `PRALAY_FRONTEND_ORIGINS` on Render to the exact Vercel production
  origin(s), comma-separated, with no trailing slash.

### Production blockers — resolve before public deployment

This source snapshot still contains prototype authentication: a hard-coded demo
administrator identity/password verifier and process-memory session storage.
Those are not suitable for a public production service. Replace them with
proper password hashing, managed secrets, durable/revocable sessions or signed
short-lived tokens, rate limiting, and an account provisioning process before
enabling authority login publicly. Do not rely on the demo credentials for a
public deployment.

The current app creates tables at startup with SQLAlchemy `create_all`; a
production release should add versioned database migrations and backups. Review
Server-Sent Events behavior and multi-instance compatibility before scaling.

## License and ownership

PRALAY-X is proprietary software. All rights are reserved by the copyright
holder, subject to third-party component licenses. See `LICENSE`.

A repository being visible on a hosting platform does not grant the public a
license to reuse the proprietary project. Prefer a **private GitLab project** for source confidentiality. Vercel and Render both support GitLab repositories; GitHub is not required for this deployment path. Third-party dependencies and assets retain their
own licenses; review them before redistribution.
