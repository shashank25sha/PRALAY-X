# PRALAY X — UI/UX update notes (v44)

Only appearance + the new Statistics section. Workflow, API calls and backend logic are unchanged.

- Black & blue palette everywhere (matches the intro). Full light/dark theme on intro, login, public portal, authority (toggle top-right; remembered).
- Intro: original blue intro, animated typed PRALAY-X, Vanta NET background (needs internet; falls back to the blue background).
- Login uses the same Vanta background as the intro.
- NEW  Statistics: authority sidebar "STATISTICS" and public portal "STATISTICS" tab. Neon charts + percentages, all computed from live data; empty until data exists.
- Login: error now shows which server was contacted; "cannot reach server" message when the backend is down.
- Starts blank: this package has NO backend/pralay_x.db. Delete your own backend/pralay_x.db (or use Reset demo data) to start blank.
- Login (demo): admin@pralayx.gov.in / PralayX@123  -> backend must be the PRALAY X backend (uvicorn app.main:app --port 8000).
- Statistics v44: continuous activity-timeline wave, scrollable shelter/long lists, bottom "System status" with 4 live animated waves (Incident monitoring, Alert service, Response operations, AI intelligence) driven by real data.
