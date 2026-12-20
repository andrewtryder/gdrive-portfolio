import {
  getJobById,
  getJobByIdempotencyKey,
  insertJob,
  resetJobToQueued,
  deleteJobById,
} from "./db";
import {
  buildGenerateImageJobs,
  resolvePhotoFilename,
  runJob,
} from "./handlers";
import { metadataPatchIdempotencyKey, syncCatalogIdempotencyKey } from "./keys";
import type {
  JobAction,
  JobRecord,
  JobType,
  QueueMessage,
  JobPayload,
} from "./types";
import { resolveRequestOrigin } from "../render/processor";

export interface EnqueueResult {
  jobs: JobRecord[];
  created: number;
  reused: number;
  requeued: number;
}

async function sendToQueue(env: Env, jobId: string): Promise<void> {
  await env.JOBS.send({ jobId } satisfies QueueMessage);
}

function isUnstartedQueuedJob(job: JobRecord): boolean {
  return job.status === "queued" && !job.startedAt;
}

async function enqueueOne(
  env: Env,
  input: {
    type: JobType;
    photoId?: string | null;
    filename?: string | null;
    idempotencyKey: string;
    payload: Record<string, unknown>;
  },
  options?: { reviveStale?: boolean }
): Promise<{ job: JobRecord; created: boolean; requeued: boolean }> {
  let existing = await getJobByIdempotencyKey(env.DB, input.idempotencyKey);
  if (existing && options?.reviveStale && isUnstartedQueuedJob(existing)) {
    await deleteJobById(env.DB, existing.id);
    existing = null;
  }

  if (existing) {
    if (existing.status === "error") {
      await resetJobToQueued(env.DB, existing.id);
      await sendToQueue(env, existing.id);
      return { job: existing, created: false, requeued: true };
    }
    if (existing.status === "queued") {
      await sendToQueue(env, existing.id);
      return { job: existing, created: false, requeued: true };
    }
    return { job: existing, created: false, requeued: false };
  }

  const id = crypto.randomUUID();
  const job = await insertJob(env.DB, {
    id,
    type: input.type,
    photoId: input.photoId,
    filename: input.filename,
    idempotencyKey: input.idempotencyKey,
    payload: input.payload as JobPayload,
  });
  await sendToQueue(env, id);
  return { job, created: true, requeued: false };
}

export async function enqueueActions(
  env: Env,
  actions: JobAction[],
  requestOrigin?: string
): Promise<EnqueueResult> {
  const jobs: JobRecord[] = [];
  let created = 0;
  let reused = 0;
  let requeued = 0;
  const origin = resolveRequestOrigin(env, requestOrigin);

  for (const action of actions) {
    if (action.action === "generate_images") {
      const filename = await resolvePhotoFilename(env.DB, action.photoId);
      const profileId = action.profile ?? "devotional";
      const destPrefix =
        action.destPrefix ?? `admin/generated/${action.photoId.slice(0, 8)}`;
      const specs = buildGenerateImageJobs(env, action.photoId, filename, {
        profileId,
        destPrefix,
        requestOrigin: action.requestOrigin ?? origin,
      });

      for (const spec of specs) {
        const {
          job,
          created: isNew,
          requeued: wasRequeued,
        } = await enqueueOne(
          env,
          {
            type: spec.type,
            photoId: spec.photoId,
            filename: spec.filename,
            idempotencyKey: spec.idempotencyKey,
            payload: spec.payload,
          },
          { reviveStale: true }
        );
        jobs.push(job);
        if (isNew) created++;
        else if (wasRequeued) requeued++;
        else reused++;
      }
      continue;
    }

    if (action.action === "save_metadata") {
      const filename = await resolvePhotoFilename(env.DB, action.photoId);
      const idempotencyKey = await metadataPatchIdempotencyKey(
        action.photoId,
        action.patch
      );
      const {
        job,
        created: isNew,
        requeued: wasRequeued,
      } = await enqueueOne(env, {
        type: "metadata_patch",
        photoId: action.photoId,
        filename,
        idempotencyKey,
        payload: {
          photoId: action.photoId,
          patch: action.patch,
        },
      });
      jobs.push(job);
      if (isNew) created++;
      else if (wasRequeued) requeued++;
      else reused++;
      continue;
    }

    if (action.action === "sync_catalog") {
      const folderId = env.GOOGLE_DRIVE_FOLDER_ID?.trim();
      if (!folderId) {
        throw new Error("GOOGLE_DRIVE_FOLDER_ID is not configured.");
      }
      const id = crypto.randomUUID();
      const job = await insertJob(env.DB, {
        id,
        type: "sync_catalog",
        photoId: null,
        filename: null,
        idempotencyKey: `${syncCatalogIdempotencyKey(folderId)}:${id}`,
        payload: { folderId },
      });
      await sendToQueue(env, id);
      jobs.push(job);
      created++;
    }
  }

  return { jobs, created, reused, requeued };
}

export async function processQueueMessage(
  env: Env,
  message: QueueMessage
): Promise<void> {
  const job = await getJobById(env.DB, message.jobId);
  if (!job) {
    console.error(
      JSON.stringify({ event: "job_not_found", jobId: message.jobId })
    );
    return;
  }

  if (job.status === "ok" || job.status === "skipped") {
    return;
  }

  await runJob(env, job);
}

/** In local dev the queue consumer can miss stale messages; run queued jobs inline. */
export async function runQueuedJobsInline(
  env: Env,
  jobIds: string[]
): Promise<void> {
  if (env.DISABLE_AUTH !== "true") return;

  for (const jobId of jobIds) {
    const job = await getJobById(env.DB, jobId);
    if (job?.status === "queued") {
      await processQueueMessage(env, { jobId });
    }
  }
}
