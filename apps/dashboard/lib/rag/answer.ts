import type { Context, ProjectRow } from "../types";
import type { ChatMsg, Llm } from "./llm";
import { keywords } from "./retrieve";

export type PublicSource = {
  id: string;
  index: number;
  title: string;
  url: string | null;
  section: string | null;
  snippet: string;
  score: number;
  sourceType: string;
};

/** Pick the ~600 character window of a passage that best matches the question */
export function bestWindow(text: string, question: string, size = 650) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= size) return t;
  const words = keywords(question);
  if (!words.length) return t.slice(0, size) + "…";
  const lower = t.toLowerCase();
  let best = 0;
  let bestScore = -1;
  for (let i = 0; i < t.length - size / 2; i += 120) {
    const win = lower.slice(i, i + size);
    const score = words.reduce((n, w) => n + (win.includes(w) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  let start = best;
  if (start > 0) {
    const dot = t.lastIndexOf(". ", start);
    start = dot > start - 200 && dot > 0 ? dot + 2 : start;
  }
  return (start > 0 ? "…" : "") + t.slice(start, start + size).trim() + (start + size < t.length ? "…" : "");
}

export function toPublicSources(contexts: Context[], question: string): PublicSource[] {
  return contexts.map((c, i) => ({
    id: c.id,
    index: i + 1,
    title: c.title,
    url: c.url,
    section: c.section,
    snippet: bestWindow(c.text, question),
    score: Number(c.score.toFixed(4)),
    sourceType: c.sourceType,
  }));
}

export function buildMessages(project: ProjectRow, question: string, contexts: Context[], history: ChatMsg[]): ChatMsg[] {
  const p = project.settings.prompt;
  const ctx = contexts
    .map((c, i) => `<source id="${i + 1}" title="${c.title.replace(/"/g, "'")}"${c.section ? ` section="${c.section.replace(/"/g, "'")}"` : ""}>\n${c.text}\n</source>`)
    .join("\n\n");
  const rules = [
    p.instructions,
    "",
    `You answer questions for "${project.name}" using the sources below.`,
    "Cite the sources you used with their number in square brackets right after the sentence, like [1] or [2, 3].",
    p.strict
      ? `Only use facts from the sources. If the sources don't contain the answer, say so briefly and reply with: "${p.fallback}"`
      : "Prefer the sources. You may add general knowledge, but say when something is not from the sources.",
    "Be concise. Use short paragraphs or bullet lists. Never mention 'sources', 'context' or 'documents provided' by those words; just answer and cite.",
    "",
    contexts.length ? `<sources>\n${ctx}\n</sources>` : "<sources>(nothing relevant was found)</sources>",
  ].join("\n");
  return [{ role: "system", content: rules }, ...history.slice(-8), { role: "user", content: question }];
}

/** Used when no AI model is connected: quote the best matching sentences with citations */
export function extractiveAnswer(project: ProjectRow, question: string, contexts: Context[]) {
  if (!contexts.length) return project.settings.prompt.fallback;
  const words = keywords(question);
  const picks: string[] = [];
  contexts.slice(0, 3).forEach((c, i) => {
    const prose = c.text.replace(/```[\s\S]*?```/g, " ").replace(/^#+\s.*$/gm, " ");
    const sentences = prose.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+/g) ?? [prose];
    const scored = sentences
      .map((s) => ({ s: s.trim(), n: words.reduce((acc, w) => acc + (s.toLowerCase().includes(w) ? 1 : 0), 0) }))
      .filter((x) => x.s.length > 25)
      .sort((a, b) => b.n - a.n)
      .slice(0, 2)
      .filter((x) => x.n > 0 || i === 0);
    if (scored.length) picks.push(`- ${scored.map((x) => x.s).join(" ")} [${i + 1}]`);
  });
  if (!picks.length) return project.settings.prompt.fallback;
  return `Here is what I found:\n\n${picks.join("\n")}\n\n_Connect an AI model in Settings to get written answers instead of quotes._`;
}

export async function* generate(llm: Llm | null, project: ProjectRow, question: string, contexts: Context[], history: ChatMsg[], signal?: AbortSignal) {
  if (!llm) {
    const text = extractiveAnswer(project, question, contexts);
    for (const piece of text.match(/\S+\s*/g) ?? [text]) {
      yield piece;
      await new Promise((r) => setTimeout(r, 6));
    }
    return;
  }
  yield* llm.stream(buildMessages(project, question, contexts, history), signal);
}

export function citedIndexes(answer: string) {
  const set = new Set<number>();
  for (const m of answer.matchAll(/\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\]/g)) m[1].split(",").forEach((n) => set.add(parseInt(n, 10)));
  return set;
}
