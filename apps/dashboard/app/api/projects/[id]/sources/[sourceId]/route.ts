import fs from "node:fs/promises";
import { one, q } from "@/lib/db";
import { handler, HttpError, json, requireProject } from "@/lib/http";
import { enqueue } from "@/lib/rag/ingest";
import { uploadDir } from "@/lib/rag/loaders";

type Ctx = { params: Promise<{ id: string; sourceId: string }> };

async function load(ctx: Ctx) {
  const { id, sourceId } = await ctx.params;
  const { project } = await requireProject(id);
  const source = await one<{ id: string; type: string }>("select id, type from sources where id=$1 and project_id=$2", [sourceId, project.id]);
  if (!source) throw new HttpError(404, "Source not found");
  return { project, source };
}

/** Re-sync now */
export const POST = handler(async (_req: Request, ctx: Ctx) => {
  const { source } = await load(ctx);
  await enqueue(source.id, true);
  return json({ ok: true });
});

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { source } = await load(ctx);
  const body = (await req.json()) as { name?: string; syncIntervalMinutes?: number };
  if (body.name) await q("update sources set name=$2 where id=$1", [source.id, body.name.trim().slice(0, 200)]);
  if (body.syncIntervalMinutes !== undefined) {
    const m = Math.max(0, Math.min(Number(body.syncIntervalMinutes), 60 * 24 * 7));
    await q(
      "update sources set sync_interval_minutes=$2, next_sync_at = case when $2::int > 0 then now() + ($2::int || ' minutes')::interval else null end where id=$1",
      [source.id, m],
    );
  }
  return json({ ok: true });
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const { source } = await load(ctx);
  await q("delete from sources where id=$1", [source.id]);
  await fs.rm(uploadDir(source.id), { recursive: true, force: true }).catch(() => {});
  return json({ ok: true });
});

/** Indexing runs after the response; give it time on serverless hosts */
export const maxDuration = 300;
