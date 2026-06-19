declare global {
  interface Env {
    DB: D1Database;
    RENDERS: R2Bucket;
    ASSETS: Fetcher;
    GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY: string;
    GOOGLE_DRIVE_FOLDER_ID: string;
    API_SECRET: string;
    ADMIN_API_SECRET: string;
    R2_PUBLIC_BASE_URL?: string;
    /** Local dev only — set true in .dev.vars to skip API auth. Never in production. */
    DISABLE_AUTH?: string;
    WORKER_PUBLIC_ORIGIN?: string;
    JOBS: Queue;
  }
}

export {};
