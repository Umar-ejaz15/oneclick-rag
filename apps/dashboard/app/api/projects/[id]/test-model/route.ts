import { handler, json, requireProject } from "@/lib/http";
import { friendlyError } from "@/lib/rag/chat";
import { getLlm } from "@/lib/rag/llm";

export const POST = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { project } = await requireProject((await params).id);
  const llm = await getLlm(project.settings.llm);
  if (!llm) return json({ ok: false, message: "No AI model is set up yet. Choose a provider and add its API key." });
  const t0 = Date.now();
  try {
    const reply = await llm.complete([{ role: "user", content: "Reply with the single word: ready" }], { maxTokens: 20 });
    return json({ ok: true, message: `${llm.label} replied "${reply.trim().slice(0, 40)}" in ${Date.now() - t0} ms` });
  } catch (e) {
    return json({ ok: false, message: friendlyError(e as Error) });
  }
});
