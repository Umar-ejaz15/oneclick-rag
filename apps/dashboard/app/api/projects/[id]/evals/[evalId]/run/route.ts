import { ALL_STRATEGIES, getEvalSet, runEval } from "@/lib/features/evals";
import { handler, HttpError, json, requireProject } from "@/lib/http";
import type { Strategy } from "@/lib/types";

type Ctx = { params: Promise<{ id: string; evalId: string }> };

/** Runs every question through each chosen strategy and scores the results */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { id, evalId } = await params;
  const { project } = await requireProject(id);
  const set = await getEvalSet(project.id, evalId);
  if (!set) throw new HttpError(404, "Test set not found");
  if (!set.cases.length) throw new HttpError(400, "Add at least one question to the test set");
  const b = (await req.json().catch(() => ({}))) as { strategies?: Strategy[]; generate?: boolean };
  const strategies = (b.strategies ?? ALL_STRATEGIES).filter((s) => ALL_STRATEGIES.includes(s));
  if (!strategies.length) throw new HttpError(400, "Pick at least one strategy");
  if (set.cases.length * strategies.length > 120) throw new HttpError(400, "That's over 120 runs. Use fewer questions or strategies.");
  const run = await runEval(project, set, { strategies, generate: b.generate !== false });
  return json({ run });
});

export const maxDuration = 300;
