import type { PhotoRecord } from "../../types";

interface PhotoRow {
  id: string;
  filename: string;
  thumbnail_link: string | null;
  drive_created_at: string | null;
  synced_at: string;
  tags: string;
  collections: string;
  sort_order: number | null;
  archived: number;
}

function rowToPhoto(row: PhotoRow): PhotoRecord {
  return {
    id: row.id,
    filename: row.filename,
    thumbnailLink: row.thumbnail_link,
    driveCreatedAt: row.drive_created_at,
    syncedAt: row.synced_at,
    tags: JSON.parse(row.tags) as string[],
    collections: JSON.parse(row.collections) as string[],
    sortOrder: row.sort_order,
    archived: row.archived === 1,
  };
}

export async function getPhotoById(
  db: D1Database,
  id: string
): Promise<PhotoRecord | null> {
  const row = await db
    .prepare(
      `SELECT id, filename, thumbnail_link, drive_created_at, synced_at, tags, collections, sort_order, archived
       FROM photos WHERE id = ?`
    )
    .bind(id)
    .first<PhotoRow>();

  return row ? rowToPhoto(row) : null;
}

export interface ListPhotosOptions {
  archived?: boolean;
  tag?: string;
  collection?: string;
  limit?: number;
  offset?: number;
}

export async function listPhotos(
  db: D1Database,
  options: ListPhotosOptions = {}
): Promise<{ photos: PhotoRecord[]; total: number }> {
  const conditions: string[] = [];
  const binds: (string | number)[] = [];

  if (options.archived === false) {
    conditions.push("archived = 0");
  } else if (options.archived === true) {
    conditions.push("archived = 1");
  }

  if (options.tag) {
    conditions.push("tags LIKE ?");
    binds.push(`%"${options.tag}"%`);
  }

  if (options.collection) {
    conditions.push("collections LIKE ?");
    binds.push(`%"${options.collection}"%`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = Math.min(options.limit ?? 100, 500);
  const offset = options.offset ?? 0;

  const countRow = await db
    .prepare(`SELECT COUNT(*) as count FROM photos ${where}`)
    .bind(...binds)
    .first<{ count: number }>();

  const rows = await db
    .prepare(
      `SELECT id, filename, thumbnail_link, drive_created_at, synced_at, tags, collections, sort_order, archived
       FROM photos ${where}
       ORDER BY sort_order IS NULL, sort_order ASC, filename ASC
       LIMIT ? OFFSET ?`
    )
    .bind(...binds, limit, offset)
    .all<PhotoRow>();

  return {
    photos: (rows.results ?? []).map(rowToPhoto),
    total: countRow?.count ?? 0,
  };
}

export async function upsertPhoto(
  db: D1Database,
  photo: PhotoRecord
): Promise<void> {
  await db
    .prepare(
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
    )
    .bind(
      photo.id,
      photo.filename,
      photo.thumbnailLink,
      photo.driveCreatedAt,
      photo.syncedAt,
      JSON.stringify(photo.tags),
      JSON.stringify(photo.collections),
      photo.sortOrder,
      photo.archived ? 1 : 0
    )
    .run();
}

export async function markMissingPhotosArchived(
  db: D1Database,
  activeIds: Set<string>
): Promise<number> {
  const rows = await db
    .prepare(`SELECT id FROM photos WHERE archived = 0`)
    .all<{ id: string }>();

  const statements = [];
  let archived = 0;
  const now = new Date().toISOString();
  for (const row of rows.results ?? []) {
    if (!activeIds.has(row.id)) {
      statements.push(
        db
          .prepare(`UPDATE photos SET archived = 1, synced_at = ? WHERE id = ?`)
          .bind(now, row.id)
      );
      archived++;
    }
  }

  if (statements.length > 0) {
    const batchSize = 100;
    for (let i = 0; i < statements.length; i += batchSize) {
      await db.batch(statements.slice(i, i + batchSize));
    }
  }

  return archived;
}

export async function updatePhotoThumbnail(
  db: D1Database,
  id: string,
  thumbnailLink: string
): Promise<PhotoRecord | null> {
  const existing = await getPhotoById(db, id);
  if (!existing) {
    return null;
  }

  const updated: PhotoRecord = {
    ...existing,
    thumbnailLink,
    syncedAt: new Date().toISOString(),
  };

  await upsertPhoto(db, updated);
  return updated;
}

export async function updatePhotoMetadata(
  db: D1Database,
  id: string,
  patch: {
    tags?: string[];
    collections?: string[];
    sortOrder?: number | null;
    archived?: boolean;
  }
): Promise<PhotoRecord | null> {
  const existing = await getPhotoById(db, id);
  if (!existing) {
    return null;
  }

  const updated: PhotoRecord = {
    ...existing,
    tags: patch.tags ?? existing.tags,
    collections: patch.collections ?? existing.collections,
    sortOrder:
      patch.sortOrder !== undefined ? patch.sortOrder : existing.sortOrder,
    archived: patch.archived ?? existing.archived,
    syncedAt: new Date().toISOString(),
  };

  await upsertPhoto(db, updated);
  return updated;
}
