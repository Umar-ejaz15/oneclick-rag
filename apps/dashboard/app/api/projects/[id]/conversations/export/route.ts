import { q } from "@/lib/db";
import { download, toCsv } from "@/lib/features/csv";
import { handler, requireProject } from "@/lib/http";

/** Every message of every conversation, as CSV (one row per message) or JSON (nested) */
export const GET = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { project } = await requireProject((await params).id);
  const format = new URL(req.url).searchParams.get("format") === "json" ? "json" : "csv";
  const rows = await q<Record<string, unknown>>(
    `select c.id as conversation_id, c.origin, c.status, m.role, m.author, m.content, m.retrieval->>'strategy' as strategy,
            m.grounding, m.rating, m.answered, m.latency_ms, m.created_at
       from messages m join conversations c on c.id=m.conversation_id
      where c.project_id=$1 order by c.created_at, m.created_at limit 50000`,
    [project.id],
  );
  const stamp = new Date().toISOString().slice(0, 10);
  const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
  if (format === "json") {
    const byConv = new Map<string, { id: string; origin: unknown; status: unknown; messages: unknown[] }>();
    for (const r of rows) {
      const id = String(r.conversation_id);
      if (!byConv.has(id)) byConv.set(id, { id, origin: r.origin, status: r.status, messages: [] });
      const { conversation_id: _c, origin: _o, status: _s, ...m } = r;
      byConv.get(id)!.messages.push(m);
    }
    return download(JSON.stringify({ project: project.name, exportedAt: new Date().toISOString(), conversations: [...byConv.values()] }, null, 2), `${slug}-conversations-${stamp}.json`, "application/json");
  }
  return download(toCsv(rows, ["conversation_id", "origin", "status", "created_at", "role", "author", "content", "strategy", "grounding", "rating", "answered", "latency_ms"]), `${slug}-conversations-${stamp}.csv`, "text/csv");
});
