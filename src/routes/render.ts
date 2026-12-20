import { Hono } from "hono";
import { getPhotoById } from "../lib/catalog/db";
import { renderPhoto } from "../lib/render/processor";
import { renderRequestSchema } from "../types";
import { requireAuth } from "../middleware/auth";

export const renderRoutes = new Hono<{ Bindings: Env }>();

renderRoutes.post(
  "/v1/photos/:id/render",
  requireAuth("apiOrAdmin"),
  async (c) => {
    const id = c.req.param("id");
    if (!id) {
      return c.json({ error: "Missing photo id" }, 400);
    }
    const body = await c.req.json().catch(() => null);
    const parsed = renderRequestSchema.safeParse(body);

    if (!parsed.success) {
      return c.json(
        { error: "Invalid render request", details: parsed.error.flatten() },
        400
      );
    }

    const photo = await getPhotoById(c.env.DB, id);
    if (!photo) {
      return c.json({ error: "Photo not found" }, 404);
    }
    if (photo.archived) {
      return c.json({ error: "Photo is archived" }, 410);
    }

    try {
      const result = await renderPhoto(
        c.env,
        id,
        parsed.data.profile,
        c.req.url,
        parsed.data.destPrefix
      );
      return c.json(result);
    } catch (err: unknown) {
      console.error("Render error:", err);
      const message = err instanceof Error ? err.message : String(err);
      return c.json({ error: message }, 500);
    }
  }
);

renderRoutes.get("/v1/renders/file/:key{.+}", async (c) => {
  const key = decodeURIComponent(c.req.param("key"));
  const object = await c.env.RENDERS.get(key);
  if (!object) {
    return c.json({ error: "Render not found" }, 404);
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=31536000, immutable");

  return new Response(object.body, { headers });
});
