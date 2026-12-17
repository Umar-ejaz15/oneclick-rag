import { q } from "@/lib/db";
import { HttpError, preflight, publicHandler, publicProject } from "@/lib/http";

export const OPTIONS = preflight;

export const POST = publicHandler(async (req) => {
  const project = await publicProject(req);
  const { messageId, rating } = (await req.json()) as { messageId?: string; rating?: number };
  if (!messageId || ![-1, 0, 1].includes(Number(rating))) throw new HttpError(400, "Send messageId and a rating of -1, 0 or 1");
  await q("update messages set rating=$3 where id=$1 and project_id=$2 and role='assistant'", [messageId, project.id, Number(rating)]);
  return Response.json({ ok: true });
});
