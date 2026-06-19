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

  // Load all existing photos in one query to avoid 1:1 D1 subrequests
  const rows = await db
    .prepare(
      `SELECT id, filename, thumbnail_link, drive_created_at, synced_at, tags, collections, sort_order, archived
       FROM photos`
    )
    .all<{
      id: string;
      filename: string;
      thumbnail_link: string | null;
      drive_created_at: string | null;
      synced_at: string;
      tags: string;
      collections: string;
      sort_order: number | null;
      archived: number;
    }>();

  const existingMap = new Map<string, PhotoRecord>();
  for (const row of rows.results ?? []) {
    existingMap.set(row.id, {
      id: row.id,
      filename: row.filename,
      thumbnailLink: row.thumbnail_link,
      driveCreatedAt: row.drive_created_at,
      syncedAt: row.synced_at,
      tags: JSON.parse(row.tags) as string[],
      collections: JSON.parse(row.collections) as string[],
      sortOrder: row.sort_order,
      archived: row.archived === 1,
    });
  }

  const upsertStmt = db.prepare(
    `INSERT INTO photos (id, filename, thumbnail_link, drive_created_at, synced_at, tags, collections, sort_order, archived)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       filename = excluded.filename,
       thumbnail_link = COALESCE(excluded.thumbnail_link, photos.thumbnail_link),
       drive_created_at = excluded.drive_created_at,
       synced_at = excluded.synced_at,
       tags = excluded.tags,
       collections = excluded.collections,
       sort_order = excluded.sort_order,
       archived = excluded.archived`
  );

  const statements = [];

  for (const file of driveFiles) {
    activeIds.add(file.id);

    try {
      const existing = existingMap.get(file.id);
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

      statements.push(
        upsertStmt.bind(
          record.id,
          record.filename,
          record.thumbnailLink,
          record.driveCreatedAt,
          record.syncedAt,
          JSON.stringify(record.tags),
          JSON.stringify(record.collections),
          record.sortOrder,
          record.archived ? 1 : 0
        )
      );
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`Failed to sync "${file.name}":`, errMsg);
      summary.errors++;
    }
  }

  // Execute database upserts in batches of 100 to stay under subrequest limits
  if (statements.length > 0) {
    const batchSize = 100;
    for (let i = 0; i < statements.length; i += batchSize) {
      await db.batch(statements.slice(i, i + batchSize));
    }
  }

  summary.archived = await markMissingPhotosArchived(db, activeIds);
  return summary;
}
