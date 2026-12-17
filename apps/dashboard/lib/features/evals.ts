import { one, q } from "../db";
import { newId } from "../ids";
import { buildMessages, extractiveAnswer } from "../rag/answer";
import { getLlm, parseJsonLoose } from "../rag/llm";
import { retrieve } from "../rag/retrieve";
import type { ProjectRow, Strategy } from "../types";
import { groundingScore } from "./grounding";

export type EvalCase = { id: string; question: string; expected: string; expectedSource: string };
export type EvalSet = { id: string; project_id: string; name: string; cases: EvalCase[]; last_run: EvalRun | null; created_at: string; updated_at: string };
export type CaseResult = { pass: boolean; termHit: number | null; sourceHit: boolean | null; grounding: number | null; ms: number; label: string; strategy: string; answer: string; error?: string };
export type StrategyScore = { strategy: Strategy; passRate: number; termRate: number | null; sourceRate: number | null; grounding: number | null; ms: number; tokens: number };
export type EvalRun = { ranAt: string; model: string | null; generate: boolean; strategies: StrategyScore[]; cases: { caseId: string; results: Record<string, CaseResult> }[] };

export const ALL_STRATEGIES: Strategy[] = ["smart", "full-context", "tree", "hybrid", "vector", "keyword"];

const terms = (s: string) => s.split(/[,\n;]/).map((t) => t.trim().toLowerCase()).filter(Boolean);

export function cleanCases(input: unknown): EvalCase[] {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, 50)
    .map((c: Partial<EvalCase>) => ({
      id: c.id && /^[\w-]{3,40}$/.test(c.id) ? c.id : newId("case"),
      question: String(c.question ?? "").trim().slice(0, 500),
      expected: String(c.expected ?? "").trim().slice(0, 500),
      expectedSource: String(c.expectedSource ?? "").trim().slice(0, 200),
    }))
    .filter((c) => c.question);
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

export async function runEval(project: ProjectRow, set: EvalSet, opts: { strategies: Strategy[]; generate: boolean }): Promise<EvalRun> {
  const llm = await getLlm(project.settings.llm);
  const scope = { projectId: project.id, conversationId: null };
  const jobs = set.cases.flatMap((c) => opts.strategies.map((s) => ({ c, s })));
  const results = await pool(jobs, 4, async ({ c, s }) => {
    const t0 = Date.now();
    try {
      const r = await retrieve(project, scope, c.question, { llm, history: [], strategy: s });
      let answer = "";
      if (opts.generate) answer = llm ? await llm.complete(buildMessages(project, c.question, r.contexts, []), { maxTokens: 500 }) : extractiveAnswer(project, c.question, r.contexts);
      const haystack = (opts.generate ? answer : r.contexts.map((x) => x.text).join(" ")).toLowerCase();
      const want = terms(c.expected);
      const termHit = want.length ? want.filter((t) => haystack.includes(t)).length / want.length : null;
      const src = c.expectedSource.toLowerCase();
      const sourceHit = src ? r.contexts.some((x) => `${x.title} ${x.section ?? ""} ${x.url ?? ""}`.toLowerCase().includes(src)) : null;
      const grounding = opts.generate ? groundingScore(answer, r.contexts) : null;
      const checks = [termHit === null ? null : termHit >= 0.999, sourceHit].filter((x): x is boolean => x !== null);
      const pass = checks.length ? checks.every(Boolean) : r.contexts.length > 0;
      const tokens = Math.round(r.contexts.reduce((n, x) => n + x.text.length, 0) / 4);
      return { c, s, tokens, res: { pass, termHit, sourceHit, grounding, ms: Date.now() - t0, label: r.label, strategy: r.strategy, answer: answer.slice(0, 1200) } as CaseResult };
    } catch (e) {
      return { c, s, tokens: 0, res: { pass: false, termHit: null, sourceHit: null, grounding: null, ms: Date.now() - t0, label: "Error", strategy: s, answer: "", error: (e as Error).message.slice(0, 200) } as CaseResult };
    }
  });
  const avg = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x !== null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const strategies: StrategyScore[] = opts.strategies.map((s) => {
    const rs = results.filter((r) => r.s === s);
    return {
      strategy: s,
      passRate: rs.filter((r) => r.res.pass).length / Math.max(1, rs.length),
      termRate: avg(rs.map((r) => r.res.termHit)),
      sourceRate: avg(rs.map((r) => (r.res.sourceHit === null ? null : r.res.sourceHit ? 1 : 0))),
      grounding: avg(rs.map((r) => r.res.grounding)),
      ms: Math.round(avg(rs.map((r) => r.res.ms)) ?? 0),
      tokens: Math.round(avg(rs.map((r) => r.tokens)) ?? 0),
    };
  });
  const cases = set.cases.map((c) => ({
    caseId: c.id,
    results: Object.fromEntries(results.filter((r) => r.c.id === c.id).map((r) => [r.s, r.res])),
  }));
  const run: EvalRun = { ranAt: new Date().toISOString(), model: llm?.label ?? null, generate: opts.generate, strategies, cases };
  await q("update eval_sets set last_run=$2, updated_at=now() where id=$1", [set.id, JSON.stringify(run)]);
  return run;
}

/** Writes test questions from your own content, so you can measure before real visitors arrive */
export async function generateCases(project: ProjectRow, count: number): Promise<EvalCase[]> {
  const secs = await q<{ title: string; path: string; content: string; doc: string }>(
    `select s.title, s.path, s.content, d.title as doc from sections s join documents d on d.id=s.document_id join sources src on src.id=s.source_id
      where s.project_id=$1 and src.conversation_id is null and length(s.content) > 80
      order by random() limit $2`,
    [project.id, count],
  );
  const llm = await getLlm(project.settings.llm);
  // Written in parallel: 8 questions take as long as 2
  const out = await pool(secs, 4, async (s): Promise<EvalCase> => {
    let question = "";
    let expected = "";
    if (llm) {
      const raw = await llm
        .complete(
          [
            { role: "system", content: "You write test questions for a help assistant. Reply with JSON only." },
            {
              role: "user",
              content: `Write one question a real visitor might ask that this passage answers, plus 1 to 3 key terms a correct answer must contain: each 1 to 3 words, copied exactly from the passage (a number, name or keyword, not a phrase).\nPassage (${s.path}):\n${s.content.slice(0, 1800)}\n\nReply as {"question": "...", "terms": ["..."]}`,
            },
          ],
          { maxTokens: 300 },
        )
        .catch(() => "");
      const j = parseJsonLoose<{ question?: string; terms?: string[] }>(raw);
      if (j?.question) {
        question = j.question;
        expected = (j.terms ?? []).filter((t) => s.content.toLowerCase().includes(String(t).toLowerCase())).join(", ");
      }
    }
    if (!question) {
      const topic = (s.title.split(":").pop() ?? s.title).replace(/[#*]/g, "").trim();
      question = /\?$/.test(topic) ? topic : `What do you say about ${topic.charAt(0).toLowerCase()}${topic.slice(1)}?`;
    }
    return { id: newId("case"), question, expected, expectedSource: s.doc };
  });
  return out;
}

export async function getEvalSet(projectId: string, id: string) {
  return one<EvalSet>("select * from eval_sets where id=$1 and project_id=$2", [id, projectId]);
}
