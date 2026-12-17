import { q } from "@/lib/db";
import { handler, json, requireProject } from "@/lib/http";

export const GET = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { project } = await requireProject((await params).id);
  const search = new URL(req.url).searchParams.get("q")?.trim();
  const rows = await q(
    `select c.id, c.title, c.origin, c.message_count, c.created_at, c.updated_at, c.metadata,
            (select count(*)::int from messages m where m.conversation_id=c.id and m.rating=1) as up,
            (select count(*)::int from messages m where m.conversation_id=c.id and m.rating=-1) as down,
            (select count(*)::int from messages m where m.conversation_id=c.id and m.role='assistant' and not m.answered) as unanswered
       from conversations c
      where c.project_id=$1 ${search ? "and exists (select 1 from messages m where m.conversation_id=c.id and m.content ilike $2)" : ""}
      order by c.updated_at desc limit 200`,
    search ? [project.id, `%${search}%`] : [project.id],
  );
  return json({ conversations: rows });
});
