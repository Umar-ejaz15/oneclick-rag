import { q } from "@/lib/db";
import { emit } from "@/lib/features/webhooks";
import { HttpError, preflight, publicHandler, publicProject } from "@/lib/http";

export const OPTIONS = preflight;

export const POST = publicHandler(async (req) => {
  const project = await publicProject(req);
  const { messageId, rating } = (await req.json()) as { messageId?: string; rating?: number };
  if (!messageId || ![-1, 0, 1].includes(Number(rating))) throw new HttpError(400, "Send messageId and a rating of -1, 0 or 1");
  const rows = await q<{ content: string; conversation_id: string }>(
    "update messages set rating=$3 where id=$1 and project_id=$2 and role='assistant' returning content, conversation_id",
    [messageId, project.id, Number(rating)],
  );
  if (rows.length && Number(rating) === -1) {
    const question = await q<{ content: string }>(
      "select content from messages where conversation_id=$1 and role='user' and created_at <= (select created_at from messages where id=$2) order by created_at desc limit 1",
      [rows[0].conversation_id, messageId],
    );
    emit(project, "feedback.negative", { conversationId: rows[0].conversation_id, messageId, question: question[0]?.content ?? null, answer: rows[0].content });
  }
  return Response.json({ ok: true });
});
