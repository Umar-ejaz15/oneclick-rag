import type { Context } from "../types";

const STOP = new Set(
  "a an and are as at be but by can could did do does for from had has have how i if in into is it its me my of on or our so than that the their them then there these they this to us was we were what when where which who why will with would you your not no yes also just only more most very here".split(" "),
);

const words = (t: string) => (t.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter((w) => !STOP.has(w));
const stem = (w: string) => w.replace(/(ing|edly|ed|es|s|ly)$/u, "");

/**
 * How much of an answer is backed by the passages it was given, from 0 to 1.
 * Each sentence counts as supported when most of its content words appear in the sources.
 * Runs in microseconds, no model needed, so every answer gets a score.
 */
export function groundingScore(answer: string, contexts: Pick<Context, "text">[]): number | null {
  if (!contexts.length) return null;
  const clean = answer
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[\d+(?:\s*,\s*\d+)*\]/g, " ")
    .replace(/[*_#>`|-]+/g, " ")
    .replace(/_Connect an AI model[^_]*_/g, " ");
  const sentences = clean
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => words(s).length >= 4);
  if (!sentences.length) return null;
  const vocab = new Set<string>();
  for (const c of contexts) for (const w of words(c.text)) vocab.add(stem(w));
  let supported = 0;
  for (const s of sentences) {
    const ws = words(s);
    const hit = ws.filter((w) => vocab.has(stem(w))).length / ws.length;
    if (hit >= 0.6) supported++;
    else if (hit >= 0.4) supported += 0.5;
  }
  return Math.round((supported / sentences.length) * 100) / 100;
}
