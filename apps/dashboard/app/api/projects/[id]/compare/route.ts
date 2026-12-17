import { handler, HttpError, json, requireProject } from "@/lib/http";
import { buildMessages, extractiveAnswer, toPublicSources } from "@/lib/rag/answer";
import { friendlyError } from "@/lib/rag/chat";
import { getLlm } from "@/lib/rag/llm";
import { retrieve } from "@/lib/rag/retrieve";
import type { Strategy } from "@/lib/types";

/** Run one question through every strategy, for evaluation */
export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { project } = await requireProject((await params).id);
  const { question, generate = true } = (await req.json()) as { question?: string; generate?: boolean };
  if (!question?.trim()) throw new HttpError(400, "Type a question to compare");
  const llm = await getLlm(project.settings.llm);
  const strategies: Strategy[] = ["smart", "full-context", "tree", "hybrid", "vector", "keyword"];
  const scope = { projectId: project.id, conversationId: null };
  const results = await Promise.all(
    strategies.map(async (strategy) => {
      const t0 = Date.now();
      try {
        const r = await retrieve(project, scope, question, { llm, history: [], strategy });
        let answer = "";
        let answerMs = 0;
        if (generate) {
          const g0 = Date.now();
          answer = llm
            ? await llm.complete(buildMessages(project, question, r.contexts, []), { maxTokens: 700 }).catch((e) => `⚠ ${friendlyError(e)}`)
            : extractiveAnswer(project, question, r.contexts);
          answerMs = Date.now() - g0;
        }
        const tokens = Math.round(r.contexts.reduce((n, c) => n + c.text.length, 0) / 4);
        return { requested: strategy, strategy: r.strategy, label: r.label, reason: r.reason, retrievalMs: r.ms, answerMs, totalMs: Date.now() - t0, contextTokens: tokens, confidence: r.confidence, sources: toPublicSources(r.contexts, question), answer };
      } catch (e) {
        return { requested: strategy, error: friendlyError(e as Error) };
      }
    }),
  );
  return json({ results, model: llm?.label ?? null });
});

/** Indexing runs after the response; give it time on serverless hosts */
export const maxDuration = 300;
