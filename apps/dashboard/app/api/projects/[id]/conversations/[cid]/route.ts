import { q } from "@/lib/db";
import { handler, json, requireProject } from "@/lib/http";

export const GET = handler(async (_req: Request, { params }: { params: Promise<{ id: string; cid: string }> }) => {
  const { id, cid } = await params;
  const { project } = await requireProject(id);
  const messages = await q(
    "select id, role, content, sources, retrieval, rating, latency_ms, answered, created_at from messages where conversation_id=$1 and project_id=$2 order by created_at",
    [cid, project.id],
  );
  return json({ messages });
});

export const DELETE = handler(async (_req: Request, { params }: { params: Promise<{ id: string; cid: string }> }) => {
  const { id, cid } = await params;
  const { project } = await requireProject(id);
  await q("delete from conversations where id=$1 and project_id=$2", [cid, project.id]);
  return json({ ok: true });
});
