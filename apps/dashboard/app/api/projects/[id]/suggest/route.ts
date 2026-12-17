import { suggestQuestions } from "@/lib/features/suggest";
import { handler, HttpError, json, requireProject } from "@/lib/http";

/** Starter questions written from the project's content (not saved; the Appearance page decides) */
export const POST = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { project } = await requireProject((await params).id);
  const questions = await suggestQuestions(project, 4);
  if (!questions.length) throw new HttpError(400, "Add some knowledge first: questions are written from your content");
  return json({ questions });
});
