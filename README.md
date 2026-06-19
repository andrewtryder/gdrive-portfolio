# gdrive-portfolio

Google Drive photo catalog and multi-profile render API on Cloudflare Workers.

**Google Drive is the source of truth** for originals and shared catalog metadata (tags, sort order, collections). Rendered derivatives live in R2. Esoteric Vernacular and future apps (print shop) consume this API.

## Quick start

```bash
cd /Users/atr/code/gdrive-portfolio
nvm use
npm install
cp .dev.vars.example .dev.vars   # GCP service account JSON only
cp .env.example .env             # Cloudflare API token — see docs/SETUP.md
npm run admin:build
npm run db:migrate:local
npm run dev
```

Open `http://localhost:8787/admin/`. Local dev vars live in `wrangler.jsonc` (`env.local`); `npm run dev` uses that environment. With `DISABLE_AUTH=true` there, the admin UI opens without login.

## Cloudflare provisioning (first time)

```bash
npx wrangler r2 bucket create gdrive-portfolio-renders
npx wrangler d1 create gdrive-portfolio-catalog
npx wrangler queues create gdrive-portfolio-jobs
```

Copy the `database_id` from D1 create output into [wrangler.jsonc](wrangler.jsonc), then:

```bash
npm run db:migrate:local    # local dev
npm run db:migrate:remote   # production
```

Set secrets on the **Worker** (runtime — not the same as the Cloudflare API token):

```bash
npx wrangler secret put GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY
npx wrangler secret put GOOGLE_DRIVE_FOLDER_ID
npx wrangler secret put API_SECRET
npx wrangler secret put ADMIN_API_SECRET
```

GitHub Actions deploy needs `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`. Full walkthrough: [docs/SETUP.md](docs/SETUP.md).

Share your Google Drive photo folder with the service account email (`client_email` in the JSON key) as **Editor** — Viewer is not enough for saving tags/metadata. If the folder is in a **Shared drive**, grant the service account **Content manager** (or Manager) on that drive.

## API

| Method | Path                      | Auth         | Description            |
| ------ | ------------------------- | ------------ | ---------------------- |
| GET    | `/health`                 | none         | Liveness               |
| POST   | `/v1/sync`                | Admin bearer | Sync Drive → D1        |
| GET    | `/v1/photos`              | API bearer   | List catalog           |
| GET    | `/v1/photos/:id`          | API bearer   | Get one photo          |
| PATCH  | `/v1/photos/:id/metadata` | Admin bearer | Tags/sort → Drive + D1 |
| POST   | `/v1/jobs/batch`          | Admin bearer | Enqueue render/metadata/sync jobs |
| GET    | `/v1/jobs`                | Admin bearer | List recent jobs (admin log)      |
| GET    | `/v1/jobs/:id`            | Admin bearer | Job detail + log lines            |
| POST   | `/v1/photos/:id/render`   | API bearer   | Render profile → R2 (sync API)    |

```bash
# Health
curl http://localhost:8787/health

# Sync (admin)
curl -X POST http://localhost:8787/v1/sync \
  -H "Authorization: Bearer $ADMIN_API_SECRET"

# List photos
curl http://localhost:8787/v1/photos \
  -H "Authorization: Bearer $API_SECRET"

# Render devotional profile (five derivatives → R2)
curl -X POST http://localhost:8787/v1/photos/<DRIVE_FILE_ID>/render \
  -H "Authorization: Bearer $API_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"profile":"devotional","destPrefix":"daily/2026-06-07"}'
```

Renders use `@cf-wasm/photon` (WASM) with the same resize rules as esotericvernacular Sharp (`withoutEnlargement` for heroes/thumb, `cover` for OG). WebP quality is Photon’s default (Sharp used 75); JPEG OG uses quality 85.

## Implementation status

| Phase                      | Status                                                 |
| -------------------------- | ------------------------------------------------------ |
| 0 Bootstrap                | Done                                                   |
| 1 Drive sync + catalog API | Done                                                   |
| 2 WASM render pipeline     | Done (`@cf-wasm/photon`)                               |
| 3 Admin UI (full grid/tag) | Done at `/admin` with job queue log panel              |
| 4 Production deploy        | CI ready; needs GitHub + Cloudflare secrets            |

See [CURSOR.md](CURSOR.md) for the full handoff checklist.

## Related docs

- [docs/SETUP.md](docs/SETUP.md) — **`.dev.vars` vs `.env.local`**, new GCP project, Cloudflare API token & Worker secrets
- [CURSOR.md](CURSOR.md) — agent handoff guide for continuing in a new Cursor window
- [docs/SERVICE_SPLIT.md](docs/SERVICE_SPLIT.md) — why this was split from esotericvernacular and how they will integrate later

## Scripts

| Script                      | Purpose                           |
| --------------------------- | --------------------------------- |
| `npm run dev`               | Local Worker                      |
| `npm run deploy`            | Deploy to Cloudflare              |
| `npm test`                  | Vitest                            |
| `npm run admin:build`       | Build React admin SPA to `admin/dist` |
| `npm run admin:dev`         | Vite dev server for admin (proxies API) |
| `npm run db:migrate:local`  | Apply D1 migrations locally       |
| `npm run db:migrate:remote` | Apply D1 migrations in production |

## Source lineage

Ported from esotericvernacular:

- `lib/google/drive.ts` → `src/lib/drive/auth.ts` + `client.ts`
- `lib/photos/sync.ts` → `src/lib/catalog/sync.ts`
- `lib/photos/index.ts` → `src/lib/render/profiles.ts` + `photon.ts` (WASM instead of Sharp)
