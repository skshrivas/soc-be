# SOC Alerts API

Standalone Express + SQLite service. Treat this directory as the **project root** for the API (its own `package.json`, deploy root, or Git repo).

## Setup

```bash
cd api
npm install
cp .env.example .env
npm run generate-seed   # creates data/alerts.seed.json (~1000 alerts) if missing
```

## Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development (`node --watch`), default port **4000** |
| `npm start` | Run server (set `NODE_ENV` and secrets via host / `.env`) |
| `npm run prod` | Same as start but forces **`NODE_ENV=production`** (Unix/macOS/Linux shells) |
| `npm run prod:install` | **`npm install`** — install deps in CI / production images (lockfile is gitignored; use pinned versions in `package.json` or adopt a lockfile policy if you need `npm ci`) |
| `npm run prod:seed` | Regenerate `data/alerts.seed.json` (e.g. fresh deploy) |
| `npm run prod:test` | Run tests with `NODE_ENV=test` |
| `npm test` | API tests (Node test runner + supertest) |
| `npm run generate-seed` | Regenerate `data/alerts.seed.json` |

## Environment

Copy `.env.example` → `.env`. Important for production:

- `NODE_ENV=production`
- `SESSION_SECRET` — strong random value
- `CORS_ORIGIN` — exact origin of the web app (HTTPS URL)
- `SEED_USERNAME` / `SEED_PASSWORD` — seeded analyst login
- `DATABASE_PATH` — optional; default `data/alerts.db` under this folder

## Production (this folder only)

**Install (CI / image build):**

```bash
cd api
npm run prod:install
```

(`package-lock.json` is gitignored in this repo; this uses `npm install`, not `npm ci`.)

**Seed data (if `data/alerts.seed.json` is missing in the artifact):**

```bash
npm run prod:seed
```

**Run the server** (set `PORT`, `SESSION_SECRET`, `CORS_ORIGIN`, `SEED_*`, optional `DATABASE_PATH` in the environment or `.env`):

```bash
npm run prod
# or: npm start   (with NODE_ENV=production already set by your host)
```

Example with inline env (adjust values):

```bash
NODE_ENV=production PORT=4000 SESSION_SECRET=... CORS_ORIGIN=https://your-web.example.com npm start
```

Use systemd, PM2, Docker, or your cloud runtime to keep the process up and inject env vars.
