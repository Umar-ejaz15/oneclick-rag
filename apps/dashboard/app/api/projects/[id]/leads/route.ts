import { q } from "@/lib/db";
import { download, toCsv } from "@/lib/features/csv";
import { handler, json, requireProject } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  const rows = await q<Record<string, unknown>>(
    `select l.id, l.name, l.email, l.phone, l.note, l.trigger, l.conversation_id, l.created_at,
            (select content from messages m where m.conversation_id=l.conversation_id and m.role='user' order by created_at limit 1) as first_question
       from leads l where l.project_id=$1 order by l.created_at desc limit 5000`,
    [project.id],
  );
  if (new URL(req.url).searchParams.get("format") === "csv")
    return download(toCsv(rows, ["created_at", "name", "email", "phone", "note", "first_question", "trigger", "conversation_id"]), `leads-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv");
  return json({ leads: rows });
});

export const DELETE = handler(async (req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  const leadId = new URL(req.url).searchParams.get("leadId");
  await q("delete from leads where id=$1 and project_id=$2", [leadId, project.id]);
  return json({ ok: true });
});
