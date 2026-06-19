CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  thumbnail_link TEXT,
  drive_created_at TEXT,
  synced_at TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  collections TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER,
  archived INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_photos_archived ON photos(archived);
CREATE INDEX IF NOT EXISTS idx_photos_sort ON photos(sort_order);
