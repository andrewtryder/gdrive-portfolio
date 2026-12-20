import { z } from "zod";
import { photoMetadataPatchSchema } from "../../types";

export const JOB_TYPES = [
  "render_spec",
  "catalog_thumb",
  "metadata_patch",
  "sync_catalog",
] as const;

export type JobType = (typeof JOB_TYPES)[number];

export const JOB_STATUSES = [
  "queued",
  "running",
  "ok",
  "skipped",
  "error",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export const renderSpecPayloadSchema = z.object({
  photoId: z.string(),
  profileId: z.enum(["devotional", "print-web", "print-large"]),
  specName: z.string(),
  destPrefix: z.string().optional(),
  requestOrigin: z.string(),
});

export const catalogThumbPayloadSchema = z.object({
  photoId: z.string(),
  profileId: z
    .enum(["devotional", "print-web", "print-large"])
    .default("devotional"),
  requestOrigin: z.string(),
});

export const metadataPatchPayloadSchema = z.object({
  photoId: z.string(),
  patch: photoMetadataPatchSchema,
});

export const syncCatalogPayloadSchema = z.object({
  folderId: z.string(),
});

export type RenderSpecPayload = z.infer<typeof renderSpecPayloadSchema>;
export type CatalogThumbPayload = z.infer<typeof catalogThumbPayloadSchema>;
export type MetadataPatchPayload = z.infer<typeof metadataPatchPayloadSchema>;
export type SyncCatalogPayload = z.infer<typeof syncCatalogPayloadSchema>;

export type JobPayload =
  | RenderSpecPayload
  | CatalogThumbPayload
  | MetadataPatchPayload
  | SyncCatalogPayload;

export interface JobRecord {
  id: string;
  type: JobType;
  photoId: string | null;
  filename: string | null;
  status: JobStatus;
  idempotencyKey: string;
  payload: JobPayload;
  result: unknown | null;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface JobLogLine {
  id: number;
  jobId: string;
  line: string;
  createdAt: string;
}

export const jobActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("generate_images"),
    photoId: z.string(),
    profile: z.enum(["devotional", "print-web", "print-large"]).optional(),
    destPrefix: z.string().optional(),
    requestOrigin: z.string().optional(),
  }),
  z.object({
    action: z.literal("save_metadata"),
    photoId: z.string(),
    patch: photoMetadataPatchSchema,
  }),
  z.object({
    action: z.literal("sync_catalog"),
  }),
]);

export const jobBatchRequestSchema = z.object({
  actions: z.array(jobActionSchema).optional(),
});

export type JobAction = z.infer<typeof jobActionSchema>;

export interface QueueMessage {
  jobId: string;
}
