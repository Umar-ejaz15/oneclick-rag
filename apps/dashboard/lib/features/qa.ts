import { q, toVector } from "../db";
import { newId } from "../ids";
import { embed } from "../rag/embed";
import { keywords } from "../rag/retrieve";
import type { ProjectRow } from "../types";

export type QaPair = {
  id: string;
  project_id: string;
  question: string;
  answer: string;
  variants: string[];
  hits: number;
  from_message_id: string | null;
  created_at: string;
  updated_at: string;
};

// Words that change how a question is phrased, not what it asks
const FILLER = new Set("using use get got way possible able make know need want also still there here okay ok hi hello thanks thank much many".split(" "));
const stem = (w: string) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/u, "") : w);
const bag = (t: string) => new Set(keywords(t).filter((w) => !FILLER.has(w)).map(stem));

/** Half overlap-of-the-larger, half overlap-of-the-smaller: tolerant of extra words, strict on missing ones */
function lexical(a: string, b: string) {
  const A = bag(a);
  const B = bag(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return 0.5 * (n / Math.max(A.size, B.size)) + 0.5 * (n / Math.min(A.size, B.size));
}

const parseVec = (v: unknown): number[] | null => {
  if (!v) return null;
  if (Array.isArray(v)) return v as number[];
  try {
    return JSON.parse(String(v));
  } catch {
    return null;
  }
};

function cosine(a: number[], b: number[]) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export async function listQa(projectId: string) {
  return q<QaPair>(
    "select id, project_id, question, answer, variants, hits, from_message_id, created_at, updated_at from qa_pairs where project_id=$1 order by updated_at desc",
    [projectId],
  );
}

async function embedQuestion(project: ProjectRow, text: string) {
  try {
    const [v] = await embed([text], project.settings.embeddings);
    return v ?? null;
  } catch {
    return null;
  }
}

export async function saveQa(project: ProjectRow, input: { id?: string; question: string; answer: string; variants?: string[]; fromMessageId?: string | null }) {
  const question = input.question.trim().slice(0, 500);
  const answer = input.answer.trim().slice(0, 8000);
  const variants = (input.variants ?? []).map((v) => v.trim()).filter(Boolean).slice(0, 10);
  if (!question || !answer) throw new Error("A question and an answer are both needed");
  const vec = await embedQuestion(project, question);
  const id = input.id ?? newId("qa");
  await q(
    `insert into qa_pairs (id, project_id, question, answer, variants, embedding, from_message_id)
     values ($1,$2,$3,$4,$5,$6,$7)
     on conflict (id) do update set question=excluded.question, answer=excluded.answer, variants=excluded.variants, embedding=excluded.embedding, updated_at=now()`,
    [id, project.id, question, answer, JSON.stringify(variants), vec ? toVector(vec) : null, input.fromMessageId ?? null],
  );
  return id;
}

/** Finds a saved answer for a question, or null. Embedding similarity when the model is good, word overlap always */
export async function matchQa(project: ProjectRow, question: string) {
  if (!project.settings.qa.enabled) return null;
  const pairs = await q<QaPair & { embedding: unknown }>(
    "select id, question, answer, variants, embedding from qa_pairs where project_id=$1 limit 1000",
    [project.id],
  );
  if (!pairs.length) return null;
  const useVectors = project.settings.embeddings.provider !== "lite";
  const qv = useVectors ? await embedQuestion(project, question) : null;
  let best: { pair: (typeof pairs)[number]; score: number } | null = null;
  for (const p of pairs) {
    const texts = [p.question, ...((p.variants as string[]) ?? [])];
    let lex = 0;
    for (const t of texts) lex = Math.max(lex, lexical(question, t));
    const pv = parseVec(p.embedding);
    const score = qv && pv ? Math.max(lex, 0.6 * cosine(qv, pv) + 0.4 * lex) : lex;
    if (!best || score > best.score) best = { pair: p, score };
  }
  if (!best || best.score < project.settings.qa.threshold) return null;
  await q("update qa_pairs set hits = hits + 1 where id=$1", [best.pair.id]).catch(() => {});
  return { id: best.pair.id, question: best.pair.question, answer: best.pair.answer, score: Math.round(best.score * 100) / 100 };
}
