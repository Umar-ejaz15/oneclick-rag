import { redactText } from "../features/pii";
import { autoSuggest } from "../features/suggest";
import { one, q, toVector } from "../db";
import { estimateTokens, newId, sha1 } from "../ids";
import { getProject } from "../projects";
import type { ProjectRow, SourceRow } from "../types";
import { chunkText } from "./chunk";
import { embed, embeddingKey } from "./embed";
import { getLlm, parseJsonLoose, type Llm } from "./llm";
import { loadSource } from "./loaders";
import type { ParsedDoc, TreeNode } from "./parse";

type QueueState = { pending: Map<string, boolean>; running: boolean };
const g = globalThis as unknown as { __ocrQueue?: QueueState };
const queue: QueueState = (g.__ocrQueue ??= { pending: new Map(), running: false });

/** Add a source to the indexing queue. force = re-embed even unchanged documents */
export async function enqueue(sourceId: string, force = false) {
  queue.pending.set(sourceId, force || queue.pending.get(sourceId) === true);
  await q("update sources set status='queued', error=null, progress='Waiting in queue' where id=$1 and status <> 'processing'", [sourceId]);
  try {
    const { after } = await import("next/server");
    after(() => drain());
  } catch {
    // Outside a request (server start-up): just run it
    void drain();
  }
}

async function drain() {
  if (queue.running) return;
  queue.running = true;
  try {
    while (queue.pending.size) {
      const [id, force] = queue.pending.entries().next().value as [string, boolean];
      queue.pending.delete(id);
      await processSource(id, force).catch((e) => console.error("[oneclick-rag] indexing failed", id, e));
    }
  } finally {
    queue.running = false;
  }
}

export async function processSource(sourceId: string, force = false) {
  const source = await one<SourceRow>("select * from sources where id=$1", [sourceId]);
  if (!source) return;
  const project = await getProject(source.project_id);
  if (!project) return;
  const progress = (msg: string) => q("update sources set progress=$2 where id=$1", [sourceId, msg]).then(() => undefined);
  await q("update sources set status='processing', error=null, progress='Reading content' where id=$1", [sourceId]);
  try {
    const docs = await loadSource(source, progress);
    const llm = project.settings.retrieval.aiSummaries ? await getLlm(project.settings.llm) : null;
    const existing = await q<{ id: string; external_id: string; content_hash: string }>(
      "select id, external_id, content_hash from documents where source_id=$1",
      [sourceId],
    );
    const byExt = new Map(existing.map((d) => [d.external_id, d]));
    const seen = new Set<string>();
    let changed = 0;
    for (let i = 0; i < docs.length; i++) {
      const doc = docs[i];
      if (seen.has(doc.externalId)) continue;
      seen.add(doc.externalId);
      const hash = sha1(JSON.stringify([doc.title, doc.url, doc.nodes]));
      const old = byExt.get(doc.externalId);
      if (old && old.content_hash === hash && !force) continue;
      if (old) await q("delete from documents where id=$1", [old.id]);
      await indexDocument(project, source, doc, hash, llm);
      changed++;
      if (i % 5 === 0 || i === docs.length - 1) await progress(`Indexed ${i + 1} of ${docs.length}`);
    }
    const stale = existing.filter((d) => !seen.has(d.external_id)).map((d) => d.id);
    if (stale.length) await q("delete from documents where id = any($1::text[])", [stale]);

    const stats = await one<{ docs: number; sections: number; chunks: number; tokens: number }>(
      `select (select count(*)::int from documents where source_id=$1) as docs,
              (select count(*)::int from sections where source_id=$1) as sections,
              (select count(*)::int from chunks where source_id=$1) as chunks,
              (select coalesce(sum(token_count),0)::int from documents where source_id=$1) as tokens`,
      [sourceId],
    );
    const summary = changed === 0 && existing.length ? "Up to date, nothing changed" : `${changed} updated, ${stale.length} removed`;
    await q(
      `update sources set status='ready', error=null, progress=$2, doc_count=$3, section_count=$4, chunk_count=$5, token_count=$6,
         last_synced_at=now(),
         next_sync_at = case when sync_interval_minutes > 0 then now() + (sync_interval_minutes || ' minutes')::interval else null end
       where id=$1`,
      [sourceId, summary, stats?.docs ?? 0, stats?.sections ?? 0, stats?.chunks ?? 0, stats?.tokens ?? 0],
    );
    if (!source.conversation_id) await autoSuggest(source.project_id).catch(() => {});
  } catch (e) {
    await q(
      `update sources set status='error', error=$2, progress=null,
         next_sync_at = case when sync_interval_minutes > 0 then now() + (sync_interval_minutes || ' minutes')::interval else null end
       where id=$1`,
      [sourceId, (e as Error).message.slice(0, 500)],
    );
  }
}

type FlatSection = { id: string; parentId: string | null; path: string; title: string; content: string; depth: number; position: number; tokens: number };

function flatten(doc: ParsedDoc, clean: (t: string) => string = (t) => t): FlatSection[] {
  const out: FlatSection[] = [];
  let pos = 0;
  const walk = (nodes: TreeNode[], parentId: string | null, trail: string[], depth: number) => {
    for (const n of nodes) {
      if (!n.content && !n.children.length) continue;
      const id = newId("sec");
      const title = n.title.trim() || "Untitled section";
      const p = [...trail, title];
      const content = clean(n.content);
      out.push({ id, parentId, path: p.join(" > "), title, content, depth, position: pos++, tokens: estimateTokens(content) });
      walk(n.children, id, p, depth + 1);
    }
  };
  walk(doc.nodes, null, [], 0);
  return out;
}

const summarize = (text: string) => {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > 220 ? t.slice(0, 217).replace(/\s\S*$/, "") + "…" : t;
};

async function aiSummaries(llm: Llm, docTitle: string, secs: FlatSection[]): Promise<Record<string, string>> {
  const targets = secs.filter((s) => s.content.length > 300).slice(0, 40);
  if (!targets.length) return {};
  const listing = targets.map((s, i) => `<section id="s${i}" title="${s.path.replace(/"/g, "'")}">\n${s.content.slice(0, 900)}\n</section>`).join("\n");
  try {
    const reply = await llm.complete(
      [
        { role: "system", content: "You write one-sentence summaries of document sections that say what questions each section can answer. Reply with JSON only." },
        { role: "user", content: `Document: ${docTitle}\n\n${listing}\n\nReturn {"summaries": {"s0": "...", "s1": "..."}}. Max 30 words each.` },
      ],
      { json: true, maxTokens: 1800 },
    );
    const parsed = parseJsonLoose<{ summaries: Record<string, string> }>(reply);
    const out: Record<string, string> = {};
    targets.forEach((s, i) => {
      const v = parsed?.summaries?.[`s${i}`];
      if (v) out[s.id] = v.slice(0, 300);
    });
    return out;
  } catch {
    return {};
  }
}

async function indexDocument(project: ProjectRow, source: SourceRow, doc: ParsedDoc, hash: string, llm: Llm | null) {
  const secs = flatten(doc, project.settings.privacy?.redactPii ? redactText : undefined);
  const docId = newId("doc");
  const tokens = secs.reduce((n, s) => n + s.tokens, 0);
  await q(
    "insert into documents (id, project_id, source_id, external_id, title, url, content_hash, token_count) values ($1,$2,$3,$4,$5,$6,$7,$8)",
    [docId, project.id, source.id, doc.externalId, doc.title.slice(0, 300), doc.url ?? null, hash, tokens],
  );
  const summaries = llm ? await aiSummaries(llm, doc.title, secs) : {};

  for (let i = 0; i < secs.length; i += 100) {
    const batch = secs.slice(i, i + 100);
    const params: unknown[] = [];
    const rows = batch.map((s, j) => {
      const b = j * 13;
      params.push(
        s.id, project.id, source.id, docId, source.conversation_id, s.parentId, s.path.slice(0, 1000), s.title.slice(0, 300),
        summaries[s.id] ?? summarize(s.content), s.content, s.depth, s.position, s.tokens,
      );
      return `(${Array.from({ length: 13 }, (_, k) => `$${b + k + 1}`).join(",")})`;
    });
    await q(
      `insert into sections (id, project_id, source_id, document_id, conversation_id, parent_id, path, title, summary, content, depth, position, token_count) values ${rows.join(",")}`,
      params,
    );
  }

  type C = { section: FlatSection; text: string; pos: number };
  const chunks: C[] = [];
  let pos = 0;
  for (const s of secs) for (const t of chunkText(s.content)) chunks.push({ section: s, text: t, pos: pos++ });
  if (!chunks.length) return;
  const vectors = await embed(
    chunks.map((c) => `${doc.title}\n${c.section.path}\n${c.text}`),
    project.settings.embeddings,
  );
  for (let i = 0; i < chunks.length; i += 100) {
    const batch = chunks.slice(i, i + 100);
    const params: unknown[] = [];
    const rows = batch.map((c, j) => {
      const b = j * 11;
      params.push(
        newId("chk"), project.id, source.id, docId, c.section.id, source.conversation_id, doc.title.slice(0, 300),
        c.section.path === doc.title ? null : c.section.path.slice(0, 1000), doc.url ?? null, c.text, c.pos,
      );
      return `(${Array.from({ length: 11 }, (_, k) => `$${b + k + 1}`).join(",")}, $${batch.length * 11 + j + 1}::vector)`;
    });
    batch.forEach((_, j) => params.push(toVector(vectors[i + j])));
    await q(
      `insert into chunks (id, project_id, source_id, document_id, section_id, conversation_id, title, section, url, content, position, embedding) values ${rows.join(",")}`,
      params,
    );
  }
}

/** Called after embedding settings change: re-embed every source of the project */
export async function reindexProject(projectId: string) {
  const project = await getProject(projectId);
  if (!project) return;
  await q("update projects set embedding_key=$2 where id=$1", [projectId, embeddingKey(project.settings.embeddings)]);
  const sources = await q<{ id: string }>("select id from sources where project_id=$1", [projectId]);
  for (const s of sources) await enqueue(s.id, true);
  // Saved Q&A answers live in the same embedding space
  await q("update qa_pairs set embedding=null where project_id=$1", [projectId]);
  const pairs = await q<{ id: string; question: string }>("select id, question from qa_pairs where project_id=$1", [projectId]);
  if (pairs.length) {
    const vecs = await embed(pairs.map((p) => p.question), project.settings.embeddings).catch(() => []);
    for (let i = 0; i < vecs.length; i++) await q("update qa_pairs set embedding=$2 where id=$1", [pairs[i].id, toVector(vecs[i])]);
  }
}

/** On server start: pick up anything that was interrupted */
export async function resumePending() {
  // A source stuck in "processing" for 15 minutes lost its worker (restart or function timeout)
  await q("update sources set status='queued' where status='processing' and (last_synced_at is null or last_synced_at < now() - interval '15 minutes')");
  const rows = await q<{ id: string }>("select id from sources where status='queued' order by created_at");
  for (const r of rows) await enqueue(r.id);
}

/** Auto re-sync: websites, APIs and databases with an interval */
export async function runDueSyncs() {
  const rows = await q<{ id: string }>(
    "select id from sources where sync_interval_minutes > 0 and next_sync_at is not null and next_sync_at <= now() and status in ('ready','error')",
  );
  for (const r of rows) await enqueue(r.id);
}
