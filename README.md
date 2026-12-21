# NaijaBiz Intelligence API

Nigerian business directory and **permitted** data collection service. It does not bypass CAPTCHA, authentication, paywalls, or robots.txt. Nationwide extraction uses OpenStreetMap Overpass (and optional official APIs / licensed files) in background jobs.

## Quick start

1. Create MySQL database (the app also creates `naijabiz` on boot).
2. Copy `.env.example` to `.env` and set `DB_*`, `JWT_SECRET`, and optional `GOOGLE_PLACES_API_KEY`.
3. `npm install`
4. `npm run migrate` (sync + seed states, LGAs, roles, admin)
5. `npm run dev`

Default admin: `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`.

API: `http://localhost:43010`  
Swagger: `http://localhost:43010/api-docs`  
Health: `http://localhost:43010/health`

Redis is optional. If Redis is down, collection still runs via the in-process worker.

## Nationwide extraction

`POST /api/collection-jobs/nationwide` queues geographic tasks for all 36 states + FCT. Progress is stored on `collection_jobs` / `collection_tasks` and shown on the dashboard. Coverage is OSM (and other configured sources) only — not a complete census.

## Production (Linux VPS)

- `npm start` or `pm2 start ecosystem.config.js`
- Nginx reverse proxy: see `deploy/nginx.conf`
- `npm run backup` for mysqldump
- Nightly cron recommended for `npm run backup`
# naijabiz_api
