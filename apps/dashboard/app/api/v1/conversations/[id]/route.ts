import { q } from "@/lib/db";
import { HttpError, preflight, publicHandler, publicProject } from "@/lib/http";

export const OPTIONS = preflight;

/** Restores a visitor's conversation after a page reload */
export const GET = publicHandler(async (req, { params }) => {
  const project = await publicProject(req);
  const { id } = await params;
  const conv = await q("select id from conversations where id=$1 and project_id=$2", [id, project.id]);
  if (!conv.length) throw new HttpError(404, "Conversation not found");
  const rows = await q<{ id: string; role: string; content: string; sources: unknown; retrieval: unknown; rating: number; created_at: string }>(
    "select id, role, content, sources, retrieval, rating, created_at from messages where conversation_id=$1 order by created_at limit 200",
    [id],
  );
  return Response.json({
    messages: rows.map((m) => ({ id: m.id, role: m.role, content: m.content, sources: m.sources, retrieval: m.retrieval ?? undefined, rating: m.rating, createdAt: new Date(m.created_at).getTime() })),
  });
});
