# gdrive-portfolio

An open-source, serverless Google Drive photo catalog and multi-profile image rendering microservice built on Cloudflare Workers, D1, R2, and Queues.

`gdrive-portfolio` turns a Google Drive folder of JPEG originals into a fast, taggable, and auto-derived web catalog API. It uses Google Drive `appProperties` as the source of truth for catalog metadata (tags, sort order, and collections) and stores cached derivatives in Cloudflare R2, exposing an administration interface and a REST API.

---

## Architecture Overview

```mermaid
flowchart TD
  Drive[Google Drive original JPEGs] -->|Sync Metadata| Worker[Cloudflare Worker]
  Worker -->|Cache Catalog| D1[(D1 SQLite Catalog)]
  Worker -->|Store Renders| R2([R2 Image Storage])
  Worker -->|Enqueue Jobs| Queue[[Cloudflare Queue]]
  Queue -->|Process Jobs| Worker
  Admin[Admin Console SPA] -->|Manage Tags/Sync| Worker
  ClientApps[Client Apps / Print Shop] -->|Consume API| Worker
```

- **Google Drive**: The absolute source of truth for original high-resolution JPEGs and shared metadata tags.
- **D1 Database**: Localized cache of the catalog metadata allowing high-performance pagination, tagging, and querying.
- **R2 Storage**: Stores the generated responsive image derivatives.
- **Cloudflare Queues**: Manages background asynchronous rendering jobs and catalog syncs.
- **Admin Console**: Built-in SPA (React/Vite) located at `/admin` for grid visualization, tagging, and manual job triggering.

---

## Quick Start

### 1. Local Setup

Clone the repository and install the dependencies:

```bash
nvm use
npm install
```

Copy the environment examples:

```bash
cp .dev.vars.example .dev.vars   # Holds your Google Service Account JSON
cp .env.example .env             # Holds Wrangler CLI authentication variables
```

### 2. Configure Google Cloud Drive Access

1. Enable the **Google Drive API** in a Google Cloud project.
2. Create a **Service Account** and download its private key as a JSON file.
3. Paste the single-line JSON key into `.dev.vars` as `GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY`.
4. In Google Drive, share your original photos folder with the Service Account email as **Editor** (write permissions are required to persist tags/metadata).
5. Add the `GOOGLE_DRIVE_FOLDER_ID` to your local `.dev.vars` file.

### 3. Provision Cloudflare Resources

Run wrangler commands to create the database, bucket, and queue:

```bash
npx wrangler r2 bucket create gdrive-portfolio-renders
npx wrangler d1 create gdrive-portfolio-catalog
npx wrangler queues create gdrive-portfolio-jobs
```

Paste the `database_id` from the D1 creation output into your local `wrangler.jsonc` file, then run:

```bash
npm run db:migrate:local
```

### 4. Start the Dev Server

Build the admin bundle and boot wrangler:

```bash
npm run admin:build
npm run dev
```

Open `http://localhost:8787/admin/` in your browser. Bypassed auth (`DISABLE_AUTH=true`) is active by default in the local environment.

---

## Production Deployment

1. Apply migrations to the production D1 database:
   ```bash
   npm run db:migrate:remote
   ```
2. Upload the secrets to the Cloudflare Worker:
   ```bash
   npx wrangler secret put GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY
   npx wrangler secret put GOOGLE_DRIVE_FOLDER_ID
   npx wrangler secret put API_SECRET
   npx wrangler secret put ADMIN_API_SECRET
   ```
3. Deploy the worker:
   ```bash
   npm run deploy
   ```

---

## WebAssembly (WASM) & Production Memory Limits

Standard Cloudflare Workers operate under a strict **128 MB memory limit per isolate** which is not configurable.

> [!WARNING]
> **WASM Memory Limitations**:
> Processing high-resolution images (e.g. 24MP+ JPEGs directly from a camera) in WebAssembly requires decoding the compressed JPEG bytes into raw, uncompressed RGBA pixel buffers in memory. A single 24-megapixel image requires roughly 96MB of raw memory buffer space, which instantly exhausts standard worker memory limits and causes WebAssembly to panic (releasing a `unreachable` exception).
>
> **Workarounds**:
>
> - **Pre-scale**: Pre-scale images to smaller sizes (e.g. under 4000px width) before placing them in Google Drive.
> - **Self-Hosted Container Fallback**: For true production on-demand high-resolution scaling, it is recommended to run a separate Node.js container service utilizing native `Sharp` (which compiles against libvips and streams chunked pixels without loading entire files into memory) and route image processing requests there.

---

## API Routes

| Method | Path                      | Auth         | Description              |
| ------ | ------------------------- | ------------ | ------------------------ |
| GET    | `/health`                 | None         | Health/Liveness status   |
| POST   | `/v1/sync`                | Admin Bearer | Trigger Drive to D1 sync |
| GET    | `/v1/photos`              | API Bearer   | List photo catalog       |
| GET    | `/v1/photos/:id`          | API Bearer   | Get photo metadata       |
| PATCH  | `/v1/photos/:id/metadata` | Admin Bearer | Save tags to Drive & D1  |
| POST   | `/v1/jobs/batch`          | Admin Bearer | Enqueue background jobs  |
| GET    | `/v1/jobs`                | Admin Bearer | List recent job status   |
| GET    | `/v1/jobs/:id`            | Admin Bearer | Fetch job details/logs   |
| POST   | `/v1/photos/:id/render`   | API Bearer   | On-demand render profile |

---

## Project Scripts

| Script                      | Purpose                             |
| --------------------------- | ----------------------------------- |
| `npm run dev`               | Start local wrangler dev server     |
| `npm run deploy`            | Deploy production Cloudflare Worker |
| `npm test`                  | Run Vitest test suites              |
| `npm run admin:build`       | Build React admin SPA assets        |
| `npm run admin:dev`         | Vite development server with proxy  |
| `npm run db:migrate:local`  | Run D1 SQLite migrations locally    |
| `npm run db:migrate:remote` | Run remote production D1 migrations |

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
