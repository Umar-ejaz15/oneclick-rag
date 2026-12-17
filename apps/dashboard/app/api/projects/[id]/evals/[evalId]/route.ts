import { q } from "@/lib/db";
import { cleanCases, getEvalSet } from "@/lib/features/evals";
import { handler, HttpError, json, requireProject } from "@/lib/http";

type Ctx = { params: Promise<{ id: string; evalId: string }> };

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id, evalId } = await params;
  const { project } = await requireProject(id);
  const set = await getEvalSet(project.id, evalId);
  if (!set) throw new HttpError(404, "Test set not found");
  const b = (await req.json()) as { name?: string; cases?: unknown };
  await q("update eval_sets set name=$2, cases=$3, updated_at=now() where id=$1", [
    evalId,
    (b.name ?? set.name).trim().slice(0, 80) || set.name,
    JSON.stringify(b.cases ? cleanCases(b.cases) : set.cases),
  ]);
  return json({ ok: true });
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { id, evalId } = await params;
  const { project } = await requireProject(id);
  await q("delete from eval_sets where id=$1 and project_id=$2", [evalId, project.id]);
  return json({ ok: true });
});
