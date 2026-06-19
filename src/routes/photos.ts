import { Hono } from "hono";
import { getDriveCredential } from "../lib/drive/auth";
import {
  getDriveFile,
  parseAppProperties,
  serializeAppProperties,
  updateDriveAppProperties,
} from "../lib/drive/client";
import {
  getPhotoById,
  listPhotos,
  updatePhotoMetadata,
} from "../lib/catalog/db";
import { photoMetadataPatchSchema } from "../types";
import { requireAuth } from "../middleware/auth";

export const photoRoutes = new Hono<{ Bindings: Env }>();

photoRoutes.get("/v1/photos", requireAuth("apiOrAdmin"), async (c) => {
  const archivedParam = c.req.query("archived");
  const archived =
    archivedParam === "true"
      ? true
      : archivedParam === "false"
        ? false
        : undefined;

  const { photos, total } = await listPhotos(c.env.DB, {
    archived,
    tag: c.req.query("tags") ?? c.req.query("tag") ?? undefined,
    collection: c.req.query("collection") ?? undefined,
    limit: Number.parseInt(c.req.query("limit") ?? "100", 10),
    offset: Number.parseInt(c.req.query("offset") ?? "0", 10),
  });

  return c.json({ photos, total, limit: photos.length });
});

photoRoutes.get("/v1/photos/:id", requireAuth("apiOrAdmin"), async (c) => {
  const id = c.req.param("id");
  if (!id) {
    return c.json({ error: "Missing photo id" }, 400);
  }
  const photo = await getPhotoById(c.env.DB, id);
  if (!photo) {
    return c.json({ error: "Photo not found" }, 404);
  }
  return c.json({ photo });
});

photoRoutes.patch(
  "/v1/photos/:id/metadata",
  requireAuth("admin"),
  async (c) => {
    const id = c.req.param("id");
    if (!id) {
      return c.json({ error: "Missing photo id" }, 400);
    }
    const body = await c.req.json().catch(() => null);
    const parsed = photoMetadataPatchSchema.safeParse(body);

    if (!parsed.success) {
      return c.json(
        { error: "Invalid metadata payload", details: parsed.error.flatten() },
        400
      );
    }

    const existing = await getPhotoById(c.env.DB, id);
    if (!existing) {
      return c.json({ error: "Photo not found" }, 404);
    }

    try {
      const creds = getDriveCredential({
        GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY:
          c.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY,
      });

      const driveFile = await getDriveFile(creds, id);
      const current = parseAppProperties(driveFile.appProperties);

      const merged = {
        tags: parsed.data.tags ?? current.tags,
        collections: parsed.data.collections ?? current.collections,
        sortOrder:
          parsed.data.sortOrder !== undefined
            ? parsed.data.sortOrder
            : current.sortOrder,
        archived:
          parsed.data.archived !== undefined
            ? parsed.data.archived
            : current.archived,
      };

      await updateDriveAppProperties(creds, id, serializeAppProperties(merged));

      const photo = await updatePhotoMetadata(c.env.DB, id, merged);
      return c.json({ photo });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const status = message.includes("denied write access") ? 403 : 500;
      return c.json({ error: message }, status);
    }
  }
);
