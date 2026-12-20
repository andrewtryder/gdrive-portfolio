# Environment setup — gdrive-portfolio

## `.dev.vars` vs `.env.local`

| File                                                   | Project                          | Used by                                                           |
| ------------------------------------------------------ | -------------------------------- | ----------------------------------------------------------------- |
| **`.dev.vars`**                                        | **gdrive-portfolio**             | GCP service account JSON only (Worker local secret)               |
| **`.env`**                                             | **gdrive-portfolio**             | `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` for Wrangler CLI |
| **`wrangler.jsonc`** (`env.local.vars` + `account_id`) | **gdrive-portfolio**             | Folder ID, API secrets, `DISABLE_AUTH` for `npm run dev`          |
| **`.env.local`**                                       | **esotericvernacular** (Next.js) | Unrelated to this Worker                                          |

**Do not put the GCP private key in `wrangler.jsonc`** — it is committed to git. Keep it in `.dev.vars` only.

`npm run dev` runs `wrangler dev --env local` with `node --env-file=.env` so Cloudflare CLI credentials stay in this repo (gitignored), not `~/.wrangler`.

---

## Quick local start

```bash
cp .dev.vars.example .dev.vars   # paste GCP service account JSON (one line)
cp .env.example .env             # CLOUDFLARE_API_TOKEN + account ID

npm install
npm run admin:build
npm run db:migrate:local
npx wrangler queues create gdrive-portfolio-jobs   # first time only
npm run dev
```

Open `http://localhost:8787/admin/`.

For admin UI hot reload during development, run `npm run dev` in one terminal and `npm run admin:dev` in another (Vite proxies API calls to port 8787).

---

## Google Cloud — new project (separate from Esoteric Vernacular)

Goal: a dedicated GCP project + service account that can read/write your photo folder on **Google Drive** (not GCS).

### 1. Create the project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Project picker → **New project**.
3. Name e.g. `gdrive-portfolio` → Create.
4. Select that project in the top bar.

### 2. Enable the Drive API

1. **APIs & Services** → **Library**.
2. Search **Google Drive API** → Enable.

(No Firebase, Firestore, or Storage APIs are required for this service.)

### 3. Create a service account

1. **IAM & Admin** → **Service accounts** → **Create service account**.
2. Name e.g. `gdrive-portfolio-drive` → Create and continue.
3. Roles: **none required** for the shared-folder pattern (access comes from Drive sharing, not IAM roles on the project).
4. Done.

### 4. Create a JSON key

1. Open the service account → **Keys** → **Add key** → **JSON** → download.
2. Paste the **entire JSON** (one line is fine) into `.dev.vars` as `GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY=...`.
3. Note the `client_email` (e.g. `gdrive-portfolio-drive@your-project.iam.gserviceaccount.com`).

Store the JSON file securely; delete the download if you don’t need it elsewhere.

### 5. Google Drive folder access

1. In [Google Drive](https://drive.google.com), open the folder that contains your JPEG originals (or create a dedicated folder).
2. **Share** → add the service account `client_email` → role **Editor** (required for tag/metadata writes).
3. Copy the folder ID from the URL:  
   `https://drive.google.com/drive/folders/FOLDER_ID_HERE`  
   Set `GOOGLE_DRIVE_FOLDER_ID` in `.dev.vars`.

**Shared drive:** open the Shared drive → **Manage members** → add the service account as **Content manager** or **Manager** (Editor on a single folder may not be enough).

### 6. Verify

```bash
npm run dev
# In admin: Sync Drive — should import photos
# Save metadata on one photo — should succeed (not 403)
```

You can keep using the **same physical Drive folder** as Esoteric Vernacular; only the **GCP project / service account** needs to be new.

---

## Cloudflare — what you need

Two different credential types:

### A. Wrangler / CI token (deploy & manage infra)

Used by **you** and **GitHub Actions** to run `wrangler deploy`, create buckets, apply D1 migrations.

**Create an API token:**

1. [Cloudflare Dashboard](https://dash.cloudflare.com/) → your account → **My Profile** → **API Tokens**.
2. **Create Token** → use template **Edit Cloudflare Workers** or custom token with:
   - Account → **Workers Scripts** → Edit
   - Account → **Workers R2 Storage** → Edit
   - Account → **D1** → Edit
   - Account → **Queues** → Edit
   - Account → **Account Settings** → Read (optional but helpful)
3. Copy the token once (shown only once).

**Account ID:** Dashboard → **Workers & Pages** → right sidebar **Account ID**.

**GitHub repository secrets** (for [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml)):

| Secret                  | Value            |
| ----------------------- | ---------------- |
| `CLOUDFLARE_API_TOKEN`  | Token from above |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID       |

Local: copy [`.env.example`](../.env.example) to `.env` in the project root:

```bash
cp .env.example .env
# Edit .env — CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID
```

`account_id` is also set in [`wrangler.jsonc`](../wrangler.jsonc). npm scripts load `.env` via `node --env-file=.env`.

### B. Worker runtime secrets (app auth + Google)

These are **not** the Cloudflare API token. They are secrets **stored on the Worker** and read as `env.*` at runtime.

| Secret                             | Purpose                                                           |
| ---------------------------------- | ----------------------------------------------------------------- |
| `GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY` | Full GCP service account JSON                                     |
| `GOOGLE_DRIVE_FOLDER_ID`           | Drive folder ID                                                   |
| `API_SECRET`                       | Bearer token for read + render API (esotericvernacular)           |
| `ADMIN_API_SECRET`                 | Bearer token for admin, sync, metadata, jobs                      |
| `R2_PUBLIC_BASE_URL`               | Optional public base URL for renders (R2 custom domain or r2.dev) |
| `WORKER_PUBLIC_ORIGIN`             | Optional; origin used in job-generated URLs                       |

**Set on production Worker:**

```bash
npx wrangler secret put GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY
npx wrangler secret put GOOGLE_DRIVE_FOLDER_ID
npx wrangler secret put API_SECRET
npx wrangler secret put ADMIN_API_SECRET
# optional:
npx wrangler secret put R2_PUBLIC_BASE_URL
npx wrangler secret put WORKER_PUBLIC_ORIGIN
```

**Do not set `DISABLE_AUTH` in production.**

Generate strong random secrets, e.g.:

```bash
openssl rand -hex 32
```

Use one value for `API_SECRET` (esotericvernacular will use this) and a different value for `ADMIN_API_SECRET`.

### C. One-time Cloudflare resources

```bash
npx wrangler r2 bucket create gdrive-portfolio-renders
npx wrangler d1 create gdrive-portfolio-catalog
npx wrangler queues create gdrive-portfolio-jobs
```

Put the D1 `database_id` from create output into [`wrangler.jsonc`](../wrangler.jsonc), then:

```bash
npm run db:migrate:local
npm run db:migrate:remote
npx wrangler deploy
```

### D. R2 public URLs (optional, Phase 4)

Either:

- Set `R2_PUBLIC_BASE_URL` to an R2 public bucket URL / custom domain, or
- Leave unset and use the Worker proxy: `/v1/renders/file/...`

---

## Variable checklist

| Variable                           | Local                             | Production            |
| ---------------------------------- | --------------------------------- | --------------------- |
| `GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY` | `.dev.vars`                       | `wrangler secret put` |
| `GOOGLE_DRIVE_FOLDER_ID`           | `wrangler.jsonc` `env.local.vars` | `wrangler secret put` |
| `API_SECRET`                       | `wrangler.jsonc` `env.local.vars` | `wrangler secret put` |
| `ADMIN_API_SECRET`                 | `wrangler.jsonc` `env.local.vars` | `wrangler secret put` |
| `DISABLE_AUTH`                     | `wrangler.jsonc` `env.local.vars` | **Never**             |
| `WORKER_PUBLIC_ORIGIN`             | `wrangler.jsonc` `env.local.vars` | Optional secret       |
| `R2_PUBLIC_BASE_URL`               | `wrangler.jsonc` `env.local.vars` | Optional secret       |
| `CLOUDFLARE_API_TOKEN`             | `.env`                            | GitHub secret         |
| `CLOUDFLARE_ACCOUNT_ID`            | `.env` + `wrangler.jsonc`         | GitHub secret         |

---

## Esoteric Vernacular integration (later)

When you wire EV to this API, add to **esotericvernacular** `.env.local` (not here):

```
PHOTO_SERVICE_URL=https://gdrive-portfolio-api.<your-subdomain>.workers.dev
PHOTO_SERVICE_API_KEY=<same as API_SECRET>
```

That is a separate repo and separate env file.
