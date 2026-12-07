# PRALAY-X deployment steps (GitLab + Vercel + Render)

## Before deployment

This is a prototype/demo snapshot, not a certified operational emergency system.
Do not enable real authority operations or rely on seeded/sample data for public
safety decisions. The current hard-coded demo login and in-memory sessions must
be replaced before exposing authority authentication publicly.

## 1. GitLab repository

1. Create a private GitLab project named `PRALAY-X`.
2. Extract this archive and open PowerShell in the folder containing `frontend`, `backend`, `README.md`, and `LICENSE`.
3. Initialize and push the project using the GitLab commands supplied in the chat.
4. Give the GitLab identity connected to Vercel and Render Maintainer access.

## 2. Render backend

Create a PostgreSQL database in Render first. Then create a Python Web Service
from the GitLab project with root directory `backend`, build command
`pip install -r requirements.txt`, and start command
`uvicorn app.main:app --host 0.0.0.0 --port $PORT`.

Set environment variables:
- `DATABASE_URL`: Render PostgreSQL **internal** connection URL (use the URL supplied by Render).
- `PRALAY_FRONTEND_ORIGINS`: exact Vercel production origin, e.g. `https://your-project.vercel.app`.

The application currently uses prototype hard-coded demo authentication and
process-memory sessions. Do not expose authority login publicly until replaced
with secure password hashing, managed credentials, expiring/revocable sessions,
rate limiting, and security tests.

## 3. Vercel frontend

Import the same private GitLab project into Vercel. Set root directory to
`frontend`, framework preset to Vite, build command `npm run build`, and output
directory `dist`. Set the build environment variable:
- `VITE_API_URL`: `https://<your-render-service>.onrender.com/api/v1`

Deploy, copy the final Vercel production origin, and add it to
`PRALAY_FRONTEND_ORIGINS` in Render. Redeploy the backend after changing CORS.

## 4. Verify

- Open `https://<your-render-service>.onrender.com/api/v1/health`.
- Open the Vercel URL and inspect browser DevTools Console/Network.
- Test all user flows, database writes, PDF generation, maps, and SSE.
- Verify database persistence across a Render redeploy.

Do not commit `.env` files, database files, virtual environments, or secrets.
