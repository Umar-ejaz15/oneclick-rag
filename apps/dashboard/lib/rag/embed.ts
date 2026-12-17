import path from "node:path";
import { DATA_DIR } from "../db";
import type { ProjectSettings } from "../types";

type Extractor = (texts: string[], o: { pooling: "mean"; normalize: boolean }) => Promise<{ tolist(): number[][] }>;
const g = globalThis as unknown as { __ocrExtractor?: Promise<Extractor> };

const LOCAL_MODEL = "Xenova/all-MiniLM-L6-v2";

async function localExtractor(): Promise<Extractor> {
  if (!g.__ocrExtractor) {
    g.__ocrExtractor = (async () => {
      const t = await import("@huggingface/transformers");
      t.env.cacheDir = path.join(DATA_DIR, "models");
      const pipe = await t.pipeline("feature-extraction", LOCAL_MODEL, { dtype: "q8" });
      return pipe as unknown as Extractor;
    })().catch((e) => {
      g.__ocrExtractor = undefined;
      throw new Error(
        `The local embedding model could not load (${(e as Error).message}). In Settings, switch embeddings to "Lite" or an OpenAI-compatible API.`,
      );
    });
  }
  return g.__ocrExtractor;
}

/** Identifies the embedding space. If it changes, every source must be re-indexed */
export function embeddingKey(s: ProjectSettings["embeddings"]) {
  if (s.provider === "local") return `local:${LOCAL_MODEL}`;
  if (s.provider === "lite") return "lite:hash-512";
  return `api:${s.baseUrl}:${s.model}`;
}

export async function embed(texts: string[], s: ProjectSettings["embeddings"]): Promise<number[][]> {
  if (!texts.length) return [];
  if (s.provider === "lite") return texts.map(liteEmbed);
  if (s.provider === "openai-compatible") {
    if (!s.baseUrl || !s.model) throw new Error("Embedding API needs a base URL and model name (Settings → Embeddings).");
    const { default: OpenAI } = await import("openai");
    const client = new OpenAI({ apiKey: s.apiKey || "none", baseURL: s.baseUrl });
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += 64) {
      const res = await client.embeddings.create({ model: s.model, input: texts.slice(i, i + 64) });
      out.push(...res.data.sort((a, b) => a.index - b.index).map((d) => d.embedding as number[]));
    }
    return out;
  }
  const ex = await localExtractor();
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 24) {
    const t = await ex(texts.slice(i, i + 24), { pooling: "mean", normalize: true });
    out.push(...t.tolist());
  }
  return out;
}

/**
 * "Lite" embeddings: feature hashing of words and word pairs.
 * No download and no API, good for keyword-style matching, weaker on meaning.
 */
export function liteEmbed(text: string): number[] {
  const dim = 512;
  const v = new Array<number>(dim).fill(0);
  const words = (text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).map(stem);
  const add = (tok: string, w: number) => {
    let h = 2166136261;
    for (let i = 0; i < tok.length; i++) h = Math.imul(h ^ tok.charCodeAt(i), 16777619);
    const idx = (h >>> 0) % dim;
    v[idx] += (h & 1 ? 1 : -1) * w;
  };
  words.forEach((w, i) => {
    add(w, 1);
    if (i > 0) add(words[i - 1] + "_" + w, 0.5);
  });
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
}

const stem = (w: string) => w.replace(/(ing|ed|es|s)$/u, "");
