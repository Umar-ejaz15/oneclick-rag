import { one, q, toVector } from "../db";
import type { Context, ProjectRow, Strategy } from "../types";
import { contextWindow } from "../providers";
import { embed } from "./embed";
import { parseJsonLoose, type ChatMsg, type Llm } from "./llm";

export type Scope = { projectId: string; conversationId: string | null };
export type Retrieval = {
  strategy: Exclude<Strategy, "smart"> | "none";
  label: string;
  reason: string;
  contexts: Context[];
  /** 0..1, how sure we are that relevant content was found */
  confidence: number;
  query: string;
  ms: number;
};

const SCOPE = "c.project_id=$1 and (c.conversation_id is null or c.conversation_id=$2)";

const STOP = new Set(
  "a an and are as at be but by can could did do does for from had has have how i if in into is it its me my of on or our please should so tell than that the their them then there these they this to us was we were what when where which who why will with would you your about any some".split(
    " ",
  ),
);

export function keywords(text: string) {
  return [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter((w) => !STOP.has(w)))].slice(0, 24);
}

type ChunkHit = { id: string; document_id: string; title: string; section: string | null; url: string | null; content: string; type: string; score: number };

const toContext = (h: ChunkHit, score: number): Context => ({
  id: h.id,
  documentId: h.document_id,
  title: h.title,
  section: h.section,
  url: h.url,
  text: h.content,
  score,
  sourceType: h.type,
});

export async function vectorSearch(project: ProjectRow, scope: Scope, query: string, k: number) {
  const [vec] = await embed([query], project.settings.embeddings);
  return q<ChunkHit>(
    `select c.id, c.document_id, c.title, c.section, c.url, c.content, s.type, 1 - (c.embedding <=> $3::vector) as score
       from chunks c join sources s on s.id = c.source_id
      where ${SCOPE} and c.embedding is not null
      order by c.embedding <=> $3::vector limit $4`,
    [scope.projectId, scope.conversationId, toVector(vec), k],
  );
}

export async function keywordSearch(scope: Scope, query: string, k: number) {
  const words = keywords(query).map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean);
  if (!words.length) return [];
  const tsq = words.map((w) => `${w}:*`).join(" | ");
  return q<ChunkHit>(
    `select c.id, c.document_id, c.title, c.section, c.url, c.content, s.type, ts_rank_cd(c.tsv, query, 32) as score
       from chunks c join sources s on s.id = c.source_id, to_tsquery('english', $3) query
      where ${SCOPE} and c.tsv @@ query
      order by score desc limit $4`,
    [scope.projectId, scope.conversationId, tsq, k],
  ).catch(() => [] as ChunkHit[]);
}

/** Vector + keyword search merged with reciprocal rank fusion */
export async function hybridSearch(project: ProjectRow, scope: Scope, query: string, k: number) {
  const [vec, kw] = await Promise.all([vectorSearch(project, scope, query, k * 3), keywordSearch(scope, query, k * 3)]);
  const fused = new Map<string, { hit: ChunkHit; rrf: number; cos: number }>();
  vec.forEach((h, i) => fused.set(h.id, { hit: h, rrf: 1 / (60 + i), cos: Number(h.score) }));
  kw.forEach((h, i) => {
    const cur = fused.get(h.id);
    if (cur) cur.rrf += 1 / (60 + i);
    else fused.set(h.id, { hit: h, rrf: 1 / (60 + i), cos: 0 });
  });
  const ranked = [...fused.values()].sort((a, b) => b.rrf - a.rrf).slice(0, k);
  return {
    contexts: ranked.map((r) => toContext(r.hit, r.rrf)),
    topCosine: Math.max(0, ...vec.slice(0, 3).map((h) => Number(h.score))),
    keywordHits: kw.length,
  };
}

/* ---------------- Full context ---------------- */

export async function contentSize(scope: Scope) {
  return (await one<{ tokens: number; sections: number; docs: number }>(
    `select coalesce(sum(token_count),0)::int as tokens, count(*)::int as sections, count(distinct document_id)::int as docs
       from sections c where ${SCOPE}`,
    [scope.projectId, scope.conversationId],
  ))!;
}

type SectionRow = {
  id: string;
  document_id: string;
  parent_id: string | null;
  path: string;
  title: string;
  summary: string;
  content: string;
  depth: number;
  position: number;
  token_count: number;
  doc_title: string;
  url: string | null;
  type: string;
};

async function loadSections(scope: Scope, withContent: boolean, documentIds?: string[]) {
  return q<SectionRow>(
    `select c.id, c.document_id, c.parent_id, c.path, c.title, c.summary, ${withContent ? "c.content" : "'' as content"}, c.depth, c.position, c.token_count,
            d.title as doc_title, d.url, s.type
       from sections c join documents d on d.id = c.document_id join sources s on s.id = c.source_id
      where ${SCOPE} ${documentIds ? "and c.document_id = any($3::text[])" : ""}
      order by d.title, c.document_id, c.position`,
    documentIds ? [scope.projectId, scope.conversationId, documentIds] : [scope.projectId, scope.conversationId],
  );
}

export async function fullContext(scope: Scope): Promise<Context[]> {
  const rows = await loadSections(scope, true);
  const byDoc = new Map<string, SectionRow[]>();
  for (const r of rows) byDoc.set(r.document_id, [...(byDoc.get(r.document_id) ?? []), r]);
  return [...byDoc.values()].map((secs) => ({
    id: secs[0].document_id,
    documentId: secs[0].document_id,
    title: secs[0].doc_title,
    section: null,
    url: secs[0].url,
    text: secs
      .filter((s) => s.content)
      .map((s) => (s.title !== secs[0].doc_title && secs.length > 1 ? `## ${s.path}\n${s.content}` : s.content))
      .join("\n\n"),
    score: 1,
    sourceType: secs[0].type,
  }));
}

/* ---------------- Vectorless tree reasoning (PageIndex / STAIR style) ---------------- */

const TREE_SYSTEM = `You are a retrieval agent. Instead of similarity search you read a document collection's table of contents, the way an expert reads the contents page of a book, and decide which sections contain the answer.
Rules:
- Think about what the question really needs (definitions, numbers, steps, exceptions, related policies).
- Pick the most specific sections. Pick a parent section only when the answer spans most of its children.
- Pick at most 5 nodes. Prefer fewer when one section clearly answers it.
- If nothing in the outline could answer the question, return an empty list.
Reply with JSON only: {"reasoning": "<one or two sentences>", "nodes": ["N1", "N7"], "confident": true}`;

function outlineText(rows: SectionRow[], labels: Map<string, string>, withSummary: boolean) {
  const lines: string[] = [];
  let lastDoc = "";
  let d = 0;
  for (const r of rows) {
    if (r.document_id !== lastDoc) {
      lastDoc = r.document_id;
      d++;
      lines.push(`\n[Document ${d}] ${r.doc_title}${r.url ? ` (${r.url})` : ""}`);
    }
    const label = `N${labels.size + 1}`;
    labels.set(label, r.id);
    const summary = withSummary && r.summary && r.summary !== r.title ? ` — ${r.summary}` : "";
    lines.push(`${"  ".repeat(r.depth + 1)}${label}. ${r.title}${summary}`);
  }
  return lines.join("\n");
}

export async function treeSearch(scope: Scope, query: string, llm: Llm, history: ChatMsg[] = []) {
  let rows = await loadSections(scope, false);
  if (!rows.length) return null;
  const conversation = history.length
    ? `Conversation so far:\n${history.map((m) => `${m.role}: ${m.content.slice(0, 300)}`).join("\n")}\n\n`
    : "";
  let reasoning = "";

  // Large collections: first choose documents from a compact outline, then sections inside them
  const docCount = new Set(rows.map((r) => r.document_id)).size;
  if (rows.length > 350 && docCount > 8) {
    const top = rows.filter((r) => r.depth === 0);
    const docLabels = new Map<string, string>();
    const docLines: string[] = [];
    let last = "";
    for (const r of top) {
      if (r.document_id === last) continue;
      last = r.document_id;
      const lbl = `D${docLabels.size + 1}`;
      docLabels.set(lbl, r.document_id);
      const heads = top.filter((t) => t.document_id === r.document_id).slice(0, 6).map((t) => t.title).join("; ");
      docLines.push(`${lbl}. ${r.doc_title} — ${heads.slice(0, 220)}`);
      if (docLabels.size >= 600) break;
    }
    const reply = await llm.complete(
      [
        { role: "system", content: TREE_SYSTEM.replace(/nodes/g, "documents").replace(/sections/g, "documents") },
        { role: "user", content: `${conversation}Question: ${query}\n\nDocuments:\n${docLines.join("\n")}\n\nReply {"reasoning": "...", "documents": ["D1"], "confident": true} with up to 6 documents.` },
      ],
      { json: true, maxTokens: 500 },
    );
    const picked = parseJsonLoose<{ documents?: string[]; reasoning?: string }>(reply);
    const docIds = (picked?.documents ?? []).map((l) => docLabels.get(String(l).trim())).filter(Boolean) as string[];
    if (!docIds.length) return null;
    reasoning = picked?.reasoning ?? "";
    rows = await loadSections(scope, false, docIds);
  }
  if (rows.length > 1500) rows = rows.filter((r) => r.depth <= 1).slice(0, 1500);

  const labels = new Map<string, string>();
  const outline = outlineText(rows, labels, rows.length <= 500);
  const reply = await llm.complete(
    [
      { role: "system", content: TREE_SYSTEM },
      { role: "user", content: `${conversation}Question: ${query}\n\nTable of contents:${outline}` },
    ],
    { json: true, maxTokens: 600 },
  );
  const parsed = parseJsonLoose<{ nodes?: string[]; reasoning?: string; confident?: boolean }>(reply);
  const ids = [...new Set((parsed?.nodes ?? []).map((n) => labels.get(String(n).trim().replace(/^n/, "N"))).filter(Boolean) as string[])].slice(0, 5);
  if (!ids.length) return { contexts: [] as Context[], confident: false, reasoning: parsed?.reasoning ?? reasoning };

  // Expand each chosen node with its descendants, so a chapter brings its sub-sections along
  const docIds = [...new Set(rows.filter((r) => ids.includes(r.id)).map((r) => r.document_id))];
  const full = await loadSections(scope, true, docIds);
  const children = new Map<string, SectionRow[]>();
  for (const r of full) if (r.parent_id) children.set(r.parent_id, [...(children.get(r.parent_id) ?? []), r]);
  const contexts: Context[] = ids
    .map((id, rank) => {
      const node = full.find((r) => r.id === id);
      if (!node) return null;
      const parts: string[] = [];
      const walk = (n: SectionRow, top: boolean) => {
        if (n.content) parts.push(top ? n.content : `### ${n.title}\n${n.content}`);
        for (const c of children.get(n.id) ?? []) walk(c, false);
      };
      walk(node, true);
      let text = parts.join("\n\n");
      if (text.length > 9000) text = text.slice(0, 9000) + "\n…";
      return {
        id: node.id,
        documentId: node.document_id,
        title: node.doc_title,
        section: node.path !== node.doc_title ? node.path : null,
        url: node.url,
        text,
        score: 1 / (rank + 1),
        sourceType: node.type,
      } satisfies Context;
    })
    .filter((c): c is Context => !!c && !!c.text.trim());
  return { contexts, confident: parsed?.confident !== false, reasoning: [reasoning, parsed?.reasoning].filter(Boolean).join(" ") };
}

/* ---------------- Query rewriting + the Smart router ---------------- */

export async function rewriteQuery(llm: Llm | null, question: string, history: ChatMsg[]) {
  if (!llm || !history.length) return question;
  try {
    const out = await llm.complete(
      [
        { role: "system", content: "Rewrite the user's latest message as one standalone search question, resolving pronouns from the conversation. Reply with the question only." },
        { role: "user", content: `${history.map((m) => `${m.role}: ${m.content.slice(0, 400)}`).join("\n")}\nuser: ${question}` },
      ],
      { maxTokens: 120 },
    );
    const t = out.trim().replace(/^["']|["']$/g, "");
    return t.length > 3 && t.length < 400 ? t : question;
  } catch {
    return question;
  }
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/**
 * How much content Smart reads in full. Set by hand, or (0) sized from the model's context window:
 * big enough to skip searching for most sites, small enough that answers start within a few seconds.
 */
export function fullContextBudget(project: ProjectRow, llm: Llm | null) {
  const set = project.settings.retrieval.fullContextBudget;
  if (set > 0) return set;
  const w = contextWindow(llm?.model);
  return w >= 1_000_000 ? 48_000 : w >= 128_000 ? 24_000 : 8_000;
}

export async function retrieve(
  project: ProjectRow,
  scope: Scope,
  question: string,
  opts: { llm: Llm | null; history: ChatMsg[]; strategy?: Strategy },
): Promise<Retrieval> {
  const t0 = Date.now();
  const s = project.settings.retrieval;
  // One way for everyone: the Smart router. A forced line is only used internally (tests, the MCP search tool)
  const strategy = opts.strategy ?? "smart";
  const k = s.topK;
  const size = await contentSize(scope);
  const done = (r: Omit<Retrieval, "ms">): Retrieval => ({ ...r, ms: Date.now() - t0 });

  if (size.sections === 0)
    return done({ strategy: "none", label: "No content yet", reason: "This project has no indexed content.", contexts: [], confidence: 0, query: question });

  const query = s.queryRewrite && opts.history.length ? await rewriteQuery(opts.llm, question, opts.history) : question;

  const runHybrid = async (why: string, kind: "hybrid" | "vector" | "keyword" = "hybrid") => {
    if (kind === "keyword") {
      const hits = await keywordSearch(scope, query, k);
      return done({ strategy: "keyword", label: `Keyword search, ${plural(hits.length, "passage")}`, reason: why, contexts: hits.map((h) => toContext(h, Number(h.score))), confidence: hits.length ? 0.6 : 0, query });
    }
    if (kind === "vector") {
      const hits = await vectorSearch(project, scope, query, k);
      return done({ strategy: "vector", label: `Vector search, ${plural(hits.length, "passage")}`, reason: why, contexts: hits.map((h) => toContext(h, Number(h.score))), confidence: Math.max(0, ...hits.map((h) => Number(h.score))), query });
    }
    const h = await hybridSearch(project, scope, query, k);
    const confidence = Math.min(1, Math.max(h.topCosine, h.keywordHits ? 0.45 : 0));
    return done({ strategy: "hybrid", label: `Hybrid search, ${plural(h.contexts.length, "passage")}`, reason: why, contexts: h.contexts, confidence, query });
  };

  const runFull = async (why: string) => {
    const contexts = await fullContext(scope);
    return done({ strategy: "full-context", label: `Read all ${plural(contexts.length, "document")}`, reason: why, contexts, confidence: 0.9, query });
  };

  const runTree = async (why: string, fallback: boolean) => {
    if (!opts.llm)
      return fallback
        ? runHybrid("Tree reasoning needs an AI model, so search was used instead.")
        : done({ strategy: "tree", label: "Tree reasoning needs an AI model", reason: "Connect an AI model in Settings to use tree reasoning.", contexts: [], confidence: 0, query });
    const t = await treeSearch(scope, query, opts.llm, opts.history).catch((e) => {
      console.warn("[oneclick-rag] tree search failed", e);
      return null;
    });
    if (t && t.contexts.length && (t.confident || !fallback))
      return done({
        strategy: "tree",
        label: `Tree reasoning over ${plural(t.contexts.length, "section")}`,
        reason: [why, t.reasoning].filter(Boolean).join(" "),
        contexts: t.contexts,
        confidence: t.confident ? 0.85 : 0.5,
        query,
      });
    if (!fallback) return done({ strategy: "tree", label: "Tree reasoning found nothing", reason: t?.reasoning || "No section looked relevant.", contexts: [], confidence: 0, query });
    return runHybrid(`Tree reasoning wasn't confident${t?.reasoning ? ` (${t.reasoning})` : ""}, so hybrid search was used.`);
  };

  switch (strategy) {
    case "full-context":
      return runFull("Full context was chosen in Settings.");
    case "tree":
      return (await runTree("Tree reasoning was chosen in Settings.", false))!;
    case "hybrid":
    case "vector":
    case "keyword":
      return runHybrid(`${strategy[0].toUpperCase()}${strategy.slice(1)} search was chosen in Settings.`, strategy);
  }

  // Smart: pick by content size, available model and confidence
  if (!opts.llm) return runHybrid("No AI model is connected, so the fastest search strategy was used.");
  if (size.tokens <= fullContextBudget(project, opts.llm))
    return runFull(`All content (about ${size.tokens.toLocaleString()} tokens) fits in the model, so nothing needed to be searched.`);
  if (size.sections <= 6000) return (await runTree(`Content is too large to read whole (${size.tokens.toLocaleString()} tokens), so the AI navigated its table of contents.`, true))!;
  return runHybrid(`Content has ${size.sections.toLocaleString()} sections, too many for an outline, so hybrid search was used.`);
}
