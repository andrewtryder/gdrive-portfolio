import { Hono } from "hono";
import {
  getJobById,
  listJobLog,
  listJobs,
  countActiveJobs,
} from "../lib/jobs/db";
import { enqueueActions, runQueuedJobsInline } from "../lib/jobs/enqueue";
import { jobBatchRequestSchema } from "../lib/jobs/types";
import { requireAuth } from "../middleware/auth";

export const jobRoutes = new Hono<{ Bindings: Env }>();

jobRoutes.post("/v1/jobs/batch", requireAuth("admin"), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = jobBatchRequestSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { error: "Invalid job batch request", details: parsed.error.flatten() },
      400
    );
  }

  if (!parsed.data.actions?.length) {
    return c.json({ error: "At least one action is required." }, 400);
  }

  try {
    const origin = new URL(c.req.url).origin;
    const result = await enqueueActions(c.env, parsed.data.actions, origin);
    c.executionCtx.waitUntil(
      runQueuedJobsInline(
        c.env,
        result.jobs.map((job) => job.id)
      )
    );
    return c.json({
      jobs: result.jobs.map(serializeJobSummary),
      created: result.created,
      reused: result.reused,
      requeued: result.requeued,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: message }, 500);
  }
});

jobRoutes.get("/v1/jobs", requireAuth("admin"), async (c) => {
  const status = c.req.query("status");
  const limit = Number.parseInt(c.req.query("limit") ?? "50", 10);
  const jobs = await listJobs(c.env.DB, {
    limit,
    status: status as
      | "queued"
      | "running"
      | "ok"
      | "skipped"
      | "error"
      | undefined,
  });

  return c.json({
    jobs: jobs.map(serializeJobSummary),
    hasActive: (await countActiveJobs(c.env.DB)) > 0,
  });
});

jobRoutes.get("/v1/jobs/:id", requireAuth("admin"), async (c) => {
  const id = c.req.param("id");
  if (!id) {
    return c.json({ error: "Missing job id" }, 400);
  }
  const job = await getJobById(c.env.DB, id);
  if (!job) {
    return c.json({ error: "Job not found" }, 404);
  }

  const log = await listJobLog(c.env.DB, id);
  return c.json({ job: serializeJobDetail(job), log });
});

function serializeJobSummary(job: {
  id: string;
  type: string;
  photoId: string | null;
  filename: string | null;
  status: string;
  payload: unknown;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}) {
  const payload = job.payload as Record<string, unknown>;
  const label =
    job.type === "render_spec"
      ? String(payload.specName ?? "")
      : job.type === "metadata_patch"
        ? "metadata"
        : job.type === "catalog_thumb"
          ? "catalog thumb"
          : "sync";

  return {
    id: job.id,
    type: job.type,
    photoId: job.photoId,
    filename: job.filename,
    label,
    status: job.status,
    error: job.error,
    createdAt: job.createdAt,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
  };
}

function serializeJobDetail(job: {
  id: string;
  type: string;
  photoId: string | null;
  filename: string | null;
  status: string;
  idempotencyKey: string;
  payload: unknown;
  result: unknown;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}) {
  return {
    ...serializeJobSummary(job),
    idempotencyKey: job.idempotencyKey,
    payload: job.payload,
    result: job.result,
  };
}
