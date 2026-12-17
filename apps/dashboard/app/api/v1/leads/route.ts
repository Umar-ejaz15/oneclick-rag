import { one, q } from "@/lib/db";
import { emit } from "@/lib/features/webhooks";
import { clientIp, HttpError, preflight, publicHandler, publicProject, rateLimit } from "@/lib/http";
import { newId } from "@/lib/ids";
import { ensureConversation } from "@/lib/rag/chat";

export const OPTIONS = preflight;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A visitor leaves contact details from the chat window */
export const POST = publicHandler(async (req) => {
  const project = await publicProject(req);
  rateLimit(`lead:${project.id}:${clientIp(req)}`, 6);
  const b = (await req.json().catch(() => ({}))) as { conversationId?: string; name?: string; email?: string; phone?: string; note?: string; trigger?: string };
  const email = String(b.email ?? "").trim().slice(0, 200);
  const name = String(b.name ?? "").trim().slice(0, 120);
  const phone = String(b.phone ?? "").trim().slice(0, 40);
  const note = String(b.note ?? "").trim().slice(0, 1000);
  if (!EMAIL.test(email)) throw new HttpError(400, "Enter a valid email address");
  if (project.settings.leads.askName && !name) throw new HttpError(400, "Enter your name");
  const cid = b.conversationId && /^[A-Za-z0-9_-]{6,64}$/.test(b.conversationId) ? b.conversationId : null;
  if (cid) await ensureConversation(project, { conversationId: cid, origin: req.headers.get("origin") });
  const id = newId("lead");
  await q("insert into leads (id, project_id, conversation_id, name, email, phone, note, trigger) values ($1,$2,$3,$4,$5,$6,$7,$8)", [
    id,
    project.id,
    cid,
    name || null,
    email,
    phone || null,
    note || null,
    String(b.trigger ?? project.settings.leads.mode).slice(0, 20),
  ]);
  if (cid) await q("update conversations set lead=$2, updated_at=now() where id=$1", [cid, JSON.stringify({ id, name, email, phone })]);
  const question = cid ? await one<{ content: string }>("select content from messages where conversation_id=$1 and role='user' order by created_at limit 1", [cid]) : null;
  emit(project, "lead.created", { leadId: id, conversationId: cid, name, email, phone, note, firstQuestion: question?.content ?? null });
  return Response.json({ ok: true, id });
});
