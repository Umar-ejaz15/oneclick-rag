import { listQa, saveQa } from "@/lib/features/qa";
import { handler, HttpError, json, requireProject } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  return json({ pairs: await listQa(project.id) });
});

export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  const b = (await req.json()) as { question?: string; answer?: string; variants?: string[] };
  try {
    const id = await saveQa(project, { question: b.question ?? "", answer: b.answer ?? "", variants: b.variants });
    return json({ id });
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
});
