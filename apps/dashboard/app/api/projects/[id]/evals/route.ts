import { q } from "@/lib/db";
import { cleanCases, generateCases } from "@/lib/features/evals";
import { handler, HttpError, json, requireProject } from "@/lib/http";
import { newId } from "@/lib/ids";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  const sets = await q("select * from eval_sets where project_id=$1 order by created_at", [project.id]);
  return json({ sets });
});

/** Create a test set, empty, from your list, or generated from your content */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  const b = (await req.json()) as { name?: string; cases?: unknown; generate?: number };
  let cases = cleanCases(b.cases);
  if (b.generate) {
    cases = await generateCases(project, Math.min(15, Math.max(1, b.generate)));
    if (!cases.length) throw new HttpError(400, "Add some knowledge first: test questions are written from your content");
  }
  const id = newId("eval");
  await q("insert into eval_sets (id, project_id, name, cases) values ($1,$2,$3,$4)", [id, project.id, (b.name ?? "").trim().slice(0, 80) || "Test set", JSON.stringify(cases)]);
  return json({ id });
});

export const maxDuration = 300;
