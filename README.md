# ProjectFlow

Frontend: React + Vite  
Backend: Express  
Database layer: Prisma (SQLite)

## Deployment

See `DEPLOYMENT.md` for production setup on Render (API + persistent SQLite disk) and Vercel (frontend).

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create `.env` from `.env.example` (if not present) and keep:
```env
VITE_API_URL=http://localhost:4000
PORT=4000
DATABASE_URL="file:./dev.db"
```

3. Generate Prisma client:
```bash
npm run prisma:generate
```

Note: the API bootstraps the `Task` table on startup for this Phase 1 baseline.

## Run

Start frontend + API together:
```bash
npm run dev
```

If needed, run only one side:
```bash
npm run dev:api
npm run dev:web
```

## API Endpoints (Phase 2)

- `GET /health`
- `GET /tasks`
- `GET /tasks?status=TODO|IN_PROGRESS|DONE`
- `GET /tasks/:id` (`:id` must be a CUID)
- `POST /tasks` with JSON body:
```json
{
  "title": "Task title",
  "description": "Optional description"
}
```
- `PATCH /tasks/:id` with any of:
```json
{
  "title": "Updated title",
  "description": "Updated description or null",
  "status": "IN_PROGRESS"
}
```
- `DELETE /tasks/:id`

Validation is enforced with Zod on task params, query, and request bodies.

## Recommended Progression

1. Phase 1: Express + Prisma
2. Phase 2: Add validation (Zod)
3. Phase 3: Add auth (JWT)
4. Phase 4: Add testing
5. Phase 5 (Optional): migrate to NestJS
