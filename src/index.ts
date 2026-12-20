import { Hono } from "hono";
import { healthRoutes } from "./routes/health";
import { syncRoutes } from "./routes/sync";
import { photoRoutes } from "./routes/photos";
import { renderRoutes } from "./routes/render";
import { jobRoutes } from "./routes/jobs";
import { syncDriveCatalog } from "./lib/catalog/sync";
import { rewriteAdminAssetRequest } from "./lib/adminAssets";
import { processQueueMessage } from "./lib/jobs/enqueue";
import { getJobById } from "./lib/jobs/db";
import type { QueueMessage } from "./lib/jobs/types";

const app = new Hono<{ Bindings: Env }>();

app.route("/", healthRoutes);
app.route("/", syncRoutes);
app.route("/", photoRoutes);
app.route("/", renderRoutes);
app.route("/", jobRoutes);

app.get("/", (c) => c.redirect("/admin/", 302));
app.get("/admin", (c) => c.redirect("/admin/", 302));

async function serveAdmin(c: { env: Env; req: { raw: Request } }) {
  return c.env.ASSETS.fetch(rewriteAdminAssetRequest(c.req.raw));
}

app.all("/admin/", serveAdmin);
app.all("/admin/*", serveAdmin);

app.notFound((c) => c.json({ error: "Not found" }, 404));

export default {
  fetch: app.fetch,
  async queue(batch: MessageBatch<QueueMessage>, env: Env): Promise<void> {
    for (const message of batch.messages) {
      try {
        await processQueueMessage(env, message.body);
        message.ack();
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        const job = await getJobById(env.DB, message.body.jobId);
        console.error(
          JSON.stringify({
            event: "queue_job_error",
            jobId: message.body.jobId,
            error: errorMsg,
            jobStatus: job?.status ?? null,
          })
        );
        // Failures are persisted in D1; ack terminal errors to avoid retry storms.
        if (
          job?.status === "error" ||
          job?.status === "ok" ||
          job?.status === "skipped"
        ) {
          message.ack();
        } else {
          message.retry();
        }
      }
    }
  },
  async scheduled(
    controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext
  ) {
    ctx.waitUntil(
      (async () => {
        try {
          const summary = await syncDriveCatalog(env.DB, env);
          console.log(
            JSON.stringify({
              event: "cron_sync",
              cron: controller.cron,
              summary,
            })
          );
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          console.error(
            JSON.stringify({ event: "cron_sync_error", error: message })
          );
        }
      })()
    );
  },
};
