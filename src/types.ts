import { z } from "zod";

export const photoMetadataPatchSchema = z.object({
  tags: z.array(z.string()).optional(),
  collections: z.array(z.string()).optional(),
  sortOrder: z.number().int().nullable().optional(),
  archived: z.boolean().optional(),
});

export const renderRequestSchema = z.object({
  profile: z.enum(["devotional", "print-web", "print-large"]),
  destPrefix: z.string().optional(),
});

export type PhotoMetadataPatch = z.infer<typeof photoMetadataPatchSchema>;
export type RenderRequest = z.infer<typeof renderRequestSchema>;

export interface PhotoRecord {
  id: string;
  filename: string;
  thumbnailLink: string | null;
  driveCreatedAt: string | null;
  syncedAt: string;
  tags: string[];
  collections: string[];
  sortOrder: number | null;
  archived: boolean;
}

export interface SyncSummary {
  added: number;
  skipped: number;
  archived: number;
  errors: number;
}

export interface DevotionalRenderUrls {
  hero2560: string;
  hero1600: string;
  hero1080: string;
  thumb: string;
  og: string;
  previewPng: string;
  socialTwitter: string;
  socialInstagram: string;
  /** Same dimensions as og.jpg — suitable for Facebook link previews. */
  socialFacebook: string;
  /** Stable catalog thumbnail used in admin grid (R2). */
  catalogThumb: string;
}

export interface RenderResponse {
  profile: string;
  photoId: string;
  urls: DevotionalRenderUrls;
  width: number;
  height: number;
  cached: boolean;
}

export function parseEnvSecrets(env: Env): {
  driveKey: string;
  folderId: string;
  apiSecret: string;
  adminSecret: string;
  r2PublicBaseUrl: string | null;
} {
  const driveKey = env.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY?.trim();
  const folderId = env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  const apiSecret = env.API_SECRET?.trim();
  const adminSecret = env.ADMIN_API_SECRET?.trim();

  if (!driveKey) {
    throw new Error("GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY is not configured.");
  }
  if (!folderId) {
    throw new Error("GOOGLE_DRIVE_FOLDER_ID is not configured.");
  }
  if (!apiSecret) {
    throw new Error("API_SECRET is not configured.");
  }
  if (!adminSecret) {
    throw new Error("ADMIN_API_SECRET is not configured.");
  }

  return {
    driveKey,
    folderId,
    apiSecret,
    adminSecret,
    r2PublicBaseUrl: env.R2_PUBLIC_BASE_URL?.trim() || null,
  };
}
