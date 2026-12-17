import { one, q } from "@/lib/db";
import { saveQa } from "@/lib/features/qa";
import { handler, HttpError, json, requireProject } from "@/lib/http";
import { newId } from "@/lib/ids";

type Ctx = { params: Promise<{ id: string; cid: string }> };

async function load(id: string, cid: string) {
  const { project, user } = await requireProject(id);
  const conv = await one<Record<string, unknown>>(
    "select id, title, origin, status, lead, metadata, visitor_id, created_at, updated_at, handoff_at from conversations where id=$1 and project_id=$2",
    [cid, project.id],
  );
  if (!conv) throw new HttpError(404, "Conversation not found");
  return { project, user, conv };
}

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { id, cid } = await params;
  const { project, conv } = await load(id, cid);
  const messages = await q(
    "select id, role, content, sources, retrieval, rating, latency_ms, answered, grounding, author, created_at from messages where conversation_id=$1 and project_id=$2 order by created_at",
    [cid, project.id],
  );
  return json({ conversation: conv, messages });
});

/** Inbox actions: reply as a person, change status, or turn a fixed answer into a saved answer */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { id, cid } = await params;
  const { project, user } = await load(id, cid);
  const b = (await req.json()) as { action: "reply" | "status" | "revise"; text?: string; status?: string; messageId?: string; question?: string };
  if (b.action === "reply") {
    const text = String(b.text ?? "").trim().slice(0, 4000);
    if (!text) throw new HttpError(400, "Type a reply");
    await q("insert into messages (id, conversation_id, project_id, role, content, author) values ($1,$2,$3,'agent',$4,$5)", [
      newId("msg"),
      cid,
      project.id,
      text,
      user.name || user.email.split("@")[0],
    ]);
    await q("update conversations set status='human', message_count = message_count + 1, updated_at=now() where id=$1", [cid]);
    return json({ ok: true });
  }
  if (b.action === "status") {
    if (!["bot", "human", "resolved", "handoff"].includes(String(b.status))) throw new HttpError(400, "Unknown status");
    await q("update conversations set status=$2, updated_at=now() where id=$1", [cid, b.status]);
    if (b.status === "bot")
      await q("insert into messages (id, conversation_id, project_id, role, content) values ($1,$2,$3,'system',$4)", [newId("msg"), cid, project.id, "The assistant is answering again."]);
    return json({ ok: true });
  }
  if (b.action === "revise") {
    const text = String(b.text ?? "").trim();
    const msg = await one<{ id: string; created_at: string }>("select id, created_at from messages where id=$1 and conversation_id=$2 and role='assistant'", [b.messageId, cid]);
    if (!msg) throw new HttpError(404, "Answer not found");
    const question =
      b.question?.trim() ||
      (await one<{ content: string }>("select content from messages where conversation_id=$1 and role='user' and created_at <= $2 order by created_at desc limit 1", [cid, msg.created_at]))?.content ||
      "";
    const qaId = await saveQa(project, { question, answer: text, fromMessageId: msg.id });
    return json({ ok: true, qaId });
  }
  throw new HttpError(400, "Unknown action");
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { id, cid } = await params;
  const { project } = await load(id, cid);
  await q("delete from conversations where id=$1 and project_id=$2", [cid, project.id]);
  return json({ ok: true });
});
