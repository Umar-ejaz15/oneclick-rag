import { one, q } from "@/lib/db";
import { emit } from "@/lib/features/webhooks";
import { HttpError, preflight, publicHandler, publicProject } from "@/lib/http";
import { newId } from "@/lib/ids";
import { ensureConversation } from "@/lib/rag/chat";

export const OPTIONS = preflight;

/** A visitor asks for a person. The conversation shows up in the dashboard Inbox */
export const POST = publicHandler(async (req) => {
  const project = await publicProject(req);
  const h = project.settings.handoff;
  if (!h.enabled) throw new HttpError(400, "Talking to a person isn't turned on for this assistant");
  const b = (await req.json().catch(() => ({}))) as { conversationId?: string; cancel?: boolean };
  if (!b.conversationId) throw new HttpError(400, "conversationId is required");
  await ensureConversation(project, { conversationId: b.conversationId, origin: req.headers.get("origin") });
  if (b.cancel) {
    await q("update conversations set status='bot', updated_at=now() where id=$1 and project_id=$2", [b.conversationId, project.id]);
    return Response.json({ status: "bot" });
  }
  const conv = await one<{ status: string }>("select status from conversations where id=$1", [b.conversationId]);
  if (conv?.status !== "handoff" && conv?.status !== "human") {
    await q("update conversations set status='handoff', handoff_at=now(), updated_at=now() where id=$1 and project_id=$2", [b.conversationId, project.id]);
    await q("insert into messages (id, conversation_id, project_id, role, content) values ($1,$2,$3,'system',$4)", [newId("msg"), b.conversationId, project.id, h.message]);
    const last = await one<{ content: string }>("select content from messages where conversation_id=$1 and role='user' order by created_at desc limit 1", [b.conversationId]);
    emit(project, "handoff.requested", { conversationId: b.conversationId, lastQuestion: last?.content ?? null });
  }
  return Response.json({ status: "handoff", message: h.message });
});
