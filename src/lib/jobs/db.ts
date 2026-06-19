import type { JobPayload, JobRecord, JobStatus, JobType } from "./types";

interface JobRow {
  id: string;
  type: string;
  photo_id: string | null;
  filename: string | null;
  status: string;
  idempotency_key: string;
  payload: string;
  result: string | null;
  error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

function rowToJob(row: JobRow): JobRecord {
  return {
    id: row.id,
    type: row.type as JobType,
    photoId: row.photo_id,
    filename: row.filename,
    status: row.status as JobStatus,
    idempotencyKey: row.idempotency_key,
    payload: JSON.parse(row.payload) as JobPayload,
    result: row.result ? (JSON.parse(row.result) as unknown) : null,
    error: row.error,
    createdAt: row.created_at,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

export async function getJobById(
  db: D1Database,
  id: string
): Promise<JobRecord | null> {
  const row = await db
    .prepare(
      `SELECT id, type, photo_id, filename, status, idempotency_key, payload, result, error, created_at, started_at, finished_at
       FROM jobs WHERE id = ?`
    )
    .bind(id)
    .first<JobRow>();

  return row ? rowToJob(row) : null;
}

export async function getJobByIdempotencyKey(
  db: D1Database,
  idempotencyKey: string
): Promise<JobRecord | null> {
  const row = await db
    .prepare(
      `SELECT id, type, photo_id, filename, status, idempotency_key, payload, result, error, created_at, started_at, finished_at
       FROM jobs WHERE idempotency_key = ?`
    )
    .bind(idempotencyKey)
    .first<JobRow>();

  return row ? rowToJob(row) : null;
}

export async function insertJob(
  db: D1Database,
  input: {
    id: string;
    type: JobType;
    photoId?: string | null;
    filename?: string | null;
    idempotencyKey: string;
    payload: JobPayload;
  }
): Promise<JobRecord> {
  const createdAt = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO jobs (id, type, photo_id, filename, status, idempotency_key, payload, created_at)
       VALUES (?, ?, ?, ?, 'queued', ?, ?, ?)`
    )
    .bind(
      input.id,
      input.type,
      input.photoId ?? null,
      input.filename ?? null,
      input.idempotencyKey,
      JSON.stringify(input.payload),
      createdAt
    )
    .run();

  const job = await getJobById(db, input.id);
  if (!job) {
    throw new Error(`Failed to insert job ${input.id}`);
  }
  return job;
}

export async function markJobRunning(
  db: D1Database,
  id: string
): Promise<void> {
  await db
    .prepare(
      `UPDATE jobs SET status = 'running', started_at = ?, error = NULL WHERE id = ?`
    )
    .bind(new Date().toISOString(), id)
    .run();
}

export async function markJobFinished(
  db: D1Database,
  id: string,
  status: Extract<JobStatus, "ok" | "skipped" | "error">,
  result?: unknown,
  error?: string
): Promise<void> {
  await db
    .prepare(
      `UPDATE jobs SET status = ?, result = ?, error = ?, finished_at = ? WHERE id = ?`
    )
    .bind(
      status,
      result !== undefined ? JSON.stringify(result) : null,
      error ?? null,
      new Date().toISOString(),
      id
    )
    .run();
}

export async function resetJobToQueued(
  db: D1Database,
  id: string
): Promise<void> {
  await db
    .prepare(
      `UPDATE jobs SET status = 'queued', result = NULL, error = NULL, started_at = NULL, finished_at = NULL WHERE id = ?`
    )
    .bind(id)
    .run();
}

export async function deleteJobById(db: D1Database, id: string): Promise<void> {
  await db.prepare(`DELETE FROM job_log WHERE job_id = ?`).bind(id).run();
  await db.prepare(`DELETE FROM jobs WHERE id = ?`).bind(id).run();
}

export async function countActiveJobs(db: D1Database): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS count FROM jobs WHERE status IN ('queued', 'running')`
    )
    .first<{ count: number }>();
  return row?.count ?? 0;
}

export async function listJobs(
  db: D1Database,
  options: { limit?: number; status?: JobStatus } = {}
): Promise<JobRecord[]> {
  const limit = Math.min(options.limit ?? 50, 200);
  const binds: string[] = [];
  let where = "";

  if (options.status) {
    where = "WHERE status = ?";
    binds.push(options.status);
  }

  const rows = await db
    .prepare(
      `SELECT id, type, photo_id, filename, status, idempotency_key, payload, result, error, created_at, started_at, finished_at
       FROM jobs ${where}
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .bind(...binds, limit)
    .all<JobRow>();

  return (rows.results ?? []).map(rowToJob);
}

export async function appendJobLog(
  db: D1Database,
  jobId: string,
  line: string
): Promise<void> {
  await db
    .prepare(`INSERT INTO job_log (job_id, line, created_at) VALUES (?, ?, ?)`)
    .bind(jobId, line, new Date().toISOString())
    .run();
}

export async function listJobLog(
  db: D1Database,
  jobId: string
): Promise<{ id: number; line: string; createdAt: string }[]> {
  const rows = await db
    .prepare(
      `SELECT id, line, created_at FROM job_log WHERE job_id = ? ORDER BY id ASC`
    )
    .bind(jobId)
    .all<{ id: number; line: string; created_at: string }>();

  return (rows.results ?? []).map((row) => ({
    id: row.id,
    line: row.line,
    createdAt: row.created_at,
  }));
}

export function hasActiveJobs(jobs: JobRecord[]): boolean {
  return jobs.some((j) => j.status === "queued" || j.status === "running");
}
