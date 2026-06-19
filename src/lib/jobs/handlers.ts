import { syncDriveCatalog } from "../catalog/sync";
import { applyMetadataPatch } from "../catalog/metadata";
import { getPhotoById } from "../catalog/db";
import {
  renderCatalogThumbnail,
  renderSingleSpec,
  resolveRequestOrigin,
} from "../render/processor";
import { DEVOTIONAL_PROFILE, getRenderProfile } from "../render/profiles";
import {
  appendJobLog,
  markJobFinished,
  markJobRunning,
} from "./db";
import type { JobRecord } from "./types";
import {
  catalogThumbPayloadSchema,
  metadataPatchPayloadSchema,
  renderSpecPayloadSchema,
  syncCatalogPayloadSchema,
} from "./types";

export async function runJob(env: Env, job: JobRecord): Promise<void> {
  await markJobRunning(env.DB, job.id);

  try {
    let result: unknown;

    switch (job.type) {
      case "render_spec": {
        const payload = renderSpecPayloadSchema.parse(job.payload);
        result = await renderSingleSpec(
          env,
          payload.photoId,
          payload.profileId,
          payload.specName,
          payload.requestOrigin,
          payload.destPrefix
        );
        break;
      }
      case "catalog_thumb": {
        const payload = catalogThumbPayloadSchema.parse(job.payload);
        result = await renderCatalogThumbnail(
          env,
          payload.photoId,
          payload.profileId,
          payload.requestOrigin
        );
        break;
      }
      case "metadata_patch": {
        const payload = metadataPatchPayloadSchema.parse(job.payload);
        result = await applyMetadataPatch(env, payload.photoId, payload.patch);
        break;
      }
      case "sync_catalog": {
        syncCatalogPayloadSchema.parse(job.payload);
        await appendJobLog(env.DB, job.id, "Starting Drive sync…");
        const summary = await syncDriveCatalog(env.DB, env);
        await appendJobLog(
          env.DB,
          job.id,
          `Done: added ${summary.added}, skipped ${summary.skipped}, archived ${summary.archived}, errors ${summary.errors}`
        );
        result = summary;
        break;
      }
      default:
        throw new Error(`Unknown job type: ${job.type as string}`);
    }

    const status =
      result &&
      typeof result === "object" &&
      "status" in result &&
      (result as { status: string }).status === "skipped"
        ? "skipped"
        : "ok";

    await markJobFinished(env.DB, job.id, status, result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    await markJobFinished(env.DB, job.id, "error", undefined, message);
  }
}

export function buildGenerateImageJobs(
  env: Env,
  photoId: string,
  filename: string | null,
  options: {
    profileId?: string;
    destPrefix?: string;
    requestOrigin?: string;
  }
): Array<{
  type: "render_spec" | "catalog_thumb";
  photoId: string;
  filename: string | null;
  payload: Record<string, unknown>;
  idempotencyKey: string;
}> {
  const profileId = options.profileId ?? "devotional";
  const profile = getRenderProfile(profileId) ?? DEVOTIONAL_PROFILE;
  const requestOrigin = resolveRequestOrigin(env, options.requestOrigin);

  const jobs: Array<{
    type: "render_spec" | "catalog_thumb";
    photoId: string;
    filename: string | null;
    payload: Record<string, unknown>;
    idempotencyKey: string;
  }> = [];

  for (const spec of profile.specs) {
    const destPrefix = options.destPrefix;
    jobs.push({
      type: "render_spec",
      photoId,
      filename,
      payload: {
        photoId,
        profileId,
        specName: spec.name,
        destPrefix,
        requestOrigin,
      },
      idempotencyKey: `render:${photoId}:${profileId}:${spec.name}:${destPrefix ?? "default"}`,
    });
  }

  jobs.push({
    type: "catalog_thumb",
    photoId,
    filename,
    payload: { photoId, profileId, requestOrigin },
    idempotencyKey: `catalog_thumb:${photoId}`,
  });

  return jobs;
}

export async function resolvePhotoFilename(
  db: D1Database,
  photoId: string
): Promise<string | null> {
  const photo = await getPhotoById(db, photoId);
  return photo?.filename ?? null;
}
