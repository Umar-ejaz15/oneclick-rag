import { q } from "@/lib/db";
import { deliver } from "@/lib/features/webhooks";
import { handler, HttpError, json, requireProject } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  const deliveries = await q("select id, event, url, status, ok, error, ms, created_at from webhook_deliveries where project_id=$1 order by created_at desc limit 25", [project.id]);
  return json({ deliveries });
});

/** Sends a test event to the saved webhook URL */
export const POST = handler(async (_req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  if (!project.settings.integrations.webhookUrl) throw new HttpError(400, "Save a webhook URL first");
  const r = await deliver(project, "ping", { message: "Test event from OneClick RAG. Your webhook is connected." });
  return json(r);
});
