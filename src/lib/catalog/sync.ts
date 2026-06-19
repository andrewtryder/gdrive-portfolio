import type { SyncSummary, PhotoRecord } from "../../types";
import { getDriveCredential } from "../drive/auth";
import { listDriveJpegs, parseAppProperties } from "../drive/client";
import { isCatalogThumbnailUrl } from "../render/profiles";
import { getPhotoById, markMissingPhotosArchived, upsertPhoto } from "./db";

export async function syncDriveCatalog(
  db: D1Database,
  env: Pick<Env, "GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY" | "GOOGLE_DRIVE_FOLDER_ID">
): Promise<SyncSummary> {
  const creds = getDriveCredential({
    GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY: env.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY,
  });
  const folderId = env.GOOGLE_DRIVE_FOLDER_ID;
  if (!folderId) {
    throw new Error("GOOGLE_DRIVE_FOLDER_ID is not configured.");
  }

  const summary: SyncSummary = {
    added: 0,
    skipped: 0,
    archived: 0,
    errors: 0,
  };

  const driveFiles = await listDriveJpegs(creds, folderId);
  const activeIds = new Set<string>();
  const syncedAt = new Date().toISOString();

  for (const file of driveFiles) {
    activeIds.add(file.id);

    try {
      const existing = await getPhotoById(db, file.id);
      const meta = parseAppProperties(file.appProperties);

      const preservedThumb = existing?.thumbnailLink;

      const record: PhotoRecord = {
        id: file.id,
        filename: file.name,
        thumbnailLink:
          preservedThumb && isCatalogThumbnailUrl(preservedThumb)
            ? preservedThumb
            : (file.thumbnailLink ?? preservedThumb ?? null),
        driveCreatedAt: file.createdTime ?? null,
        syncedAt,
        tags: meta.tags.length ? meta.tags : (existing?.tags ?? []),
        collections: meta.collections.length
          ? meta.collections
          : (existing?.collections ?? []),
        sortOrder:
          meta.sortOrder !== null
            ? meta.sortOrder
            : (existing?.sortOrder ?? null),
        archived: meta.archived,
      };

      if (!existing) {
        summary.added++;
      } else {
        summary.skipped++;
      }

      await upsertPhoto(db, record);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`Failed to sync "${file.name}":`, errMsg);
      summary.errors++;
    }
  }

  summary.archived = await markMissingPhotosArchived(db, activeIds);
  return summary;
}
