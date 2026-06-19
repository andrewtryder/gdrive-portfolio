import { Hono } from "hono";
import { syncDriveCatalog } from "../lib/catalog/sync";
import { isAuthBypassed, isAuthorized, requireAuth } from "../middleware/auth";

export const syncRoutes = new Hono<{ Bindings: Env }>();

syncRoutes.get("/v1/admin/verify", async (c) => {
  if (isAuthBypassed(c)) {
    return c.json({ ok: true, authDisabled: true });
  }

  const header = c.req.header("Authorization");
  const token = header?.startsWith("Bearer ")
    ? header.slice("Bearer ".length).trim()
    : null;

  if (!token || !isAuthorized(token, c.env, "admin")) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  return c.json({ ok: true, authDisabled: false });
});

syncRoutes.post("/v1/sync", requireAuth("admin"), async (c) => {
  try {
    const summary = await syncDriveCatalog(c.env.DB, c.env);
    return c.json({ success: true, summary });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Sync failed:", message);
    return c.json({ success: false, error: message }, 500);
  }
});
