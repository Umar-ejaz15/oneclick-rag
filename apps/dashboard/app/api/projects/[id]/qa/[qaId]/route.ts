import { one, q } from "@/lib/db";
import { saveQa } from "@/lib/features/qa";
import { handler, HttpError, json, requireProject } from "@/lib/http";

type Ctx = { params: Promise<{ id: string; qaId: string }> };

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id, qaId } = await params;
  const { project } = await requireProject(id);
  const exists = await one("select 1 from qa_pairs where id=$1 and project_id=$2", [qaId, project.id]);
  if (!exists) throw new HttpError(404, "Saved answer not found");
  const b = (await req.json()) as { question?: string; answer?: string; variants?: string[] };
  try {
    await saveQa(project, { id: qaId, question: b.question ?? "", answer: b.answer ?? "", variants: b.variants });
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
  return json({ ok: true });
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { id, qaId } = await params;
  const { project } = await requireProject(id);
  await q("delete from qa_pairs where id=$1 and project_id=$2", [qaId, project.id]);
  return json({ ok: true });
});
