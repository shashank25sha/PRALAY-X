# PRALAY-X deployment readiness checklist

This file records what is prepared and what remains blocked for public hosting.

## Prepared in this package

- Vite frontend deployment rewrite configuration (`frontend/vercel.json`).
- Frontend API URL documented through `frontend/.env.example`.
- Backend reads `DATABASE_URL`; SQLite remains the local default.
- PostgreSQL connection URL normalization and psycopg 3 dependency.
- Backend CORS allow-list remains configurable through `PRALAY_FRONTEND_ORIGINS`.
- `.gitignore` excludes local virtual environments, databases, build output, and
  local environment files while retaining `.env.example` templates.
- Proprietary All Rights Reserved notice replaces the previous MIT license.

## Must be completed before enabling public authority access

1. Replace hard-coded demo login credentials and SHA-256 password verification
   with Argon2id or bcrypt and environment-managed credentials/account creation.
2. Replace process-memory sessions with secure, expiring, revocable sessions or
   short-lived signed tokens; add login rate limiting and security tests.
3. Configure Render PostgreSQL, backups, and versioned migrations.
4. Set exact Vercel origins in Render `PRALAY_FRONTEND_ORIGINS` and the Render
   HTTPS API URL in Vercel `VITE_API_URL`.
5. Test all APIs, PDF generation, maps, SSE, and database writes against the
   hosted services.
6. Conduct a security review and verify all third-party asset/library licenses.
7. Keep the platform clearly marked as a demonstration unless verified live
   data sources, operational approvals, and safety processes are implemented.

**Do not treat a successful build or health endpoint as production certification.**
