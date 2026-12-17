import { one, q } from "@/lib/db";
import { HttpError, preflight, publicHandler, publicProject } from "@/lib/http";

export const OPTIONS = preflight;

/**
 * Restores a visitor's conversation after a page reload.
 * With ?since=<ms> it returns only newer messages: the widget polls this while a person is replying.
 */
export const GET = publicHandler(async (req, { params }) => {
  const project = await publicProject(req);
  const { id } = await params;
  const conv = await one<{ status: string; lead: unknown }>("select status, lead from conversations where id=$1 and project_id=$2", [id, project.id]);
  if (!conv) throw new HttpError(404, "Conversation not found");
  const since = Number(new URL(req.url).searchParams.get("since") || 0);
  const rows = await q<{ id: string; role: string; content: string; sources: unknown; retrieval: unknown; rating: number; grounding: number | null; author: string | null; created_at: string }>(
    `select id, role, content, sources, retrieval, rating, grounding, author, created_at from messages
      where conversation_id=$1 ${since ? "and created_at > to_timestamp($2::double precision / 1000)" : ""}
      order by created_at limit 200`,
    since ? [id, since] : [id],
  );
  return Response.json({
    status: conv.status,
    hasLead: !!conv.lead,
    messages: rows.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      sources: m.sources,
      retrieval: m.retrieval ?? undefined,
      rating: m.rating,
      grounding: m.grounding ?? undefined,
      author: m.author ?? undefined,
      createdAt: new Date(m.created_at).getTime(),
    })),
  });
});
