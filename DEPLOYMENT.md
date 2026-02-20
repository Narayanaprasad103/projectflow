# Production Deployment

This project is split into:
- Frontend: Vite/React
- Backend: Express API
- DB: SQLite via Prisma

## 1) Deploy API on Render

`render.yaml` is already included. In Render:
1. New -> Blueprint -> connect this repo.
2. Render will create `projectflow-api`.
3. Set these env vars in Render service:
   - `APP_BASE_URL=https://<your-vercel-domain>`
   - `GMAIL_SENDER_EMAIL=<gmail address>`
   - `GMAIL_CLIENT_ID=<google oauth client id>`
   - `GMAIL_CLIENT_SECRET=<google oauth client secret>`
   - `GMAIL_REFRESH_TOKEN=<google oauth refresh token>`

Notes:
- `DATABASE_URL` is already set to `file:/var/data/dev.db` in blueprint.
- Persistent disk is configured at `/var/data` so SQLite data survives restarts.
- Health check endpoint is `/health`.

## 2) Deploy frontend on Vercel

`vercel.json` is included for SPA routing.

In Vercel:
1. Import this repository.
2. Set env var:
   - `VITE_API_URL=https://<your-render-api-domain>`
3. Deploy.

After deploy, copy Vercel URL and set it into Render `APP_BASE_URL`.

## 3) Gmail API setup for invite email

In Google Cloud:
1. Enable Gmail API.
2. Configure OAuth consent screen.
3. Create OAuth Client ID (Web app).
4. Generate refresh token with offline access for sender account.
5. Put values into Render env vars listed above.

Fallback behavior:
- If Gmail config is missing/invalid, app falls back to `mailto:` draft.

## 4) Verify

1. Open frontend URL.
2. Sign up / login.
3. Create project.
4. Invite by email.
5. Confirm API health:
   - `https://<render-api-domain>/health` should return `{ "ok": true }`.
