import { q } from "@/lib/db";
import { handler, json, requireProject } from "@/lib/http";

const FILTERS: Record<string, string> = {
  all: "",
  human: "and c.status in ('handoff','human')",
  unanswered: "and exists (select 1 from messages m where m.conversation_id=c.id and m.role='assistant' and not m.answered)",
  downvoted: "and exists (select 1 from messages m where m.conversation_id=c.id and m.rating=-1)",
  leads: "and c.lead is not null",
  resolved: "and c.status='resolved'",
};

export const GET = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { project } = await requireProject((await params).id);
  const url = new URL(req.url);
  const search = url.searchParams.get("q")?.trim();
  const filter = FILTERS[url.searchParams.get("filter") ?? "all"] ?? "";
  const rows = await q(
    `select c.id, c.title, c.origin, c.status, c.lead, c.message_count, c.created_at, c.updated_at, c.handoff_at, c.metadata,
            (select count(*)::int from messages m where m.conversation_id=c.id and m.rating=1) as up,
            (select count(*)::int from messages m where m.conversation_id=c.id and m.rating=-1) as down,
            (select count(*)::int from messages m where m.conversation_id=c.id and m.role='assistant' and not m.answered) as unanswered,
            (select avg(m.grounding)::float from messages m where m.conversation_id=c.id and m.grounding is not null) as grounding,
            (select m.content from messages m where m.conversation_id=c.id and m.role in ('user','assistant','agent') order by m.created_at desc limit 1) as last_message
       from conversations c
      where c.project_id=$1 ${filter} ${search ? "and exists (select 1 from messages m where m.conversation_id=c.id and m.content ilike $2)" : ""}
      order by (c.status='handoff') desc, c.updated_at desc limit 200`,
    search ? [project.id, `%${search}%`] : [project.id],
  );
  const counts = await q<{ k: string; n: number }>(
    `select 'human' as k, count(*)::int as n from conversations where project_id=$1 and status in ('handoff','human')
     union all select 'all', count(*)::int from conversations where project_id=$1`,
    [project.id],
  );
  return json({ conversations: rows, counts: Object.fromEntries(counts.map((c) => [c.k, c.n])) });
});
