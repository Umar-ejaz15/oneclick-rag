import * as cheerio from "cheerio";

/** One node of a document's table of contents */
export type TreeNode = { title: string; content: string; children: TreeNode[] };

/** A parsed document: the unit we sync, index and cite */
export type ParsedDoc = {
  externalId: string;
  title: string;
  url?: string | null;
  nodes: TreeNode[];
};

const clean = (s: string) =>
  s
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Markdown or plain text → tree, using # headings when present */
export function parseMarkdown(text: string, fallbackTitle: string): { title: string; nodes: TreeNode[] } {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const root: TreeNode = { title: fallbackTitle, content: "", children: [] };
  const stack: { level: number; node: TreeNode }[] = [{ level: 0, node: root }];
  let buf: string[] = [];
  let inFence = false;
  const flush = () => {
    const top = stack[stack.length - 1].node;
    const t = clean(buf.join("\n"));
    if (t) top.content = top.content ? `${top.content}\n\n${t}` : t;
    buf = [];
  };
  let firstH1: string | null = null;
  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    const m = !inFence && line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (m) {
      flush();
      const level = m[1].length;
      const title = m[2].replace(/[*_`]/g, "").trim();
      if (level === 1 && !firstH1 && root.children.length === 0 && !root.content) {
        firstH1 = title;
        continue;
      }
      while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
      const node: TreeNode = { title, content: "", children: [] };
      stack[stack.length - 1].node.children.push(node);
      stack.push({ level, node });
    } else buf.push(line);
  }
  flush();
  const title = firstH1 || fallbackTitle;
  if (!root.children.length) return { title, nodes: splitFlat(root.content, title) };
  const nodes: TreeNode[] = [];
  if (root.content) nodes.push({ title: "Introduction", content: root.content, children: [] });
  nodes.push(...root.children);
  return { title, nodes };
}

/** Text with no headings: group paragraphs into sections named after their first line */
export function splitFlat(text: string, title: string, target = 2400): TreeNode[] {
  const t = clean(text);
  if (!t) return [];
  if (t.length <= target) return [{ title, content: t, children: [] }];
  const paras = t.split(/\n\s*\n/);
  const out: TreeNode[] = [];
  let cur: string[] = [];
  let len = 0;
  const push = () => {
    if (!cur.length) return;
    const body = cur.join("\n\n");
    out.push({ title: headline(body), content: body, children: [] });
    cur = [];
    len = 0;
  };
  for (const p of paras) {
    if (len + p.length > target && cur.length) push();
    cur.push(p);
    len += p.length;
  }
  push();
  return out;
}

function headline(s: string) {
  const first = s.split("\n").find((l) => l.trim().length > 3) ?? s;
  const t = first.trim().replace(/\s+/g, " ");
  return t.length > 70 ? t.slice(0, 67).replace(/\s\S*$/, "") + "…" : t;
}

/** HTML page (website or Word export) → title + tree from h1–h4 */
export function parseHtml(html: string, url?: string): { title: string; nodes: TreeNode[]; links: string[] } {
  const $ = cheerio.load(html);
  const links: string[] = [];
  $("a[href]").each((_, a) => {
    const href = $(a).attr("href");
    if (href) links.push(href);
  });
  const docTitle =
    $("meta[property='og:title']").attr("content")?.trim() || $("title").first().text().trim() || $("h1").first().text().trim() || url || "Untitled page";
  $("script,style,noscript,svg,iframe,form,button,template,[aria-hidden='true'],nav,footer,header,aside,.cookie,#cookie-banner").remove();
  const main = $("main").first().length ? $("main").first() : $("article").first().length ? $("article").first() : $("body");
  const md: string[] = [];
  main.find("h1,h2,h3,h4,p,li,pre,blockquote,td,th,dt,dd,figcaption").each((_, el) => {
    const tag = (el as { tagName?: string }).tagName?.toLowerCase() ?? "p";
    const node = $(el);
    if (tag !== "pre" && node.parents("li,td,th,blockquote").length && tag !== "li") return;
    const text = clean(node.text());
    if (!text) return;
    if (/^h[1-4]$/.test(tag)) md.push(`\n${"#".repeat(Number(tag[1]))} ${text}\n`);
    else if (tag === "li") md.push(`- ${text}`);
    else if (tag === "pre") md.push("```\n" + node.text().trim() + "\n```");
    else md.push(text + "\n");
  });
  let text = md.join("\n");
  if (clean(text).length < 40) text = clean(main.text());
  const parsed = parseMarkdown(text, docTitle.split(/\s[|–-]\s/)[0].trim() || docTitle);
  return { title: parsed.title || docTitle, nodes: parsed.nodes, links };
}

export async function parsePdf(buf: Buffer, fallbackTitle: string): Promise<{ title: string; nodes: TreeNode[] }> {
  const { getDocumentProxy, extractText } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: false });
  const pages = (Array.isArray(text) ? text : [text]).map((p) => clean(String(p)));
  let title = fallbackTitle;
  try {
    const meta = await pdf.getMetadata();
    const t = (meta?.info as { Title?: string } | undefined)?.Title;
    if (t && t.trim().length > 3) title = t.trim();
  } catch {
    /* no metadata */
  }
  const pageNodes: TreeNode[] = pages
    .map((p, i) => ({ title: `Page ${i + 1}: ${headline(p)}`, content: p, children: [] as TreeNode[] }))
    .filter((n) => n.content.length > 0);
  if (pageNodes.length <= 30) return { title, nodes: pageNodes };
  // Long PDFs: group pages ten at a time so the outline stays readable
  const groups: TreeNode[] = [];
  for (let i = 0; i < pageNodes.length; i += 10) {
    const kids = pageNodes.slice(i, i + 10);
    groups.push({ title: `Pages ${i + 1}–${i + kids.length}`, content: "", children: kids });
  }
  return { title, nodes: groups };
}

export async function parseDocx(buf: Buffer, fallbackTitle: string) {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.convertToHtml({ buffer: buf });
  const parsed = parseHtml(`<html><body><main>${value}</main></body></html>`);
  return { title: parsed.title && parsed.title !== "Untitled page" ? parsed.title : fallbackTitle, nodes: parsed.nodes };
}

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [head, ...rest] = rows.filter((r) => r.some((c) => c.trim()));
  if (!head) return [];
  return rest.map((r) => Object.fromEntries(head.map((h, i) => [h.trim() || `col${i + 1}`, (r[i] ?? "").trim()])));
}

const SECRET_FIELD = /pass(word)?|secret|token|hash|salt|api[_-]?key|private|credit|card|cvv|ssn/i;
const TITLE_FIELDS = ["title", "name", "label", "subject", "question", "heading", "product", "slug", "email", "id", "_id"];

/** A database row or API record → readable text, with secret-looking fields removed */
export function recordToDoc(
  record: Record<string, unknown>,
  opts: { collection: string; idField?: string; exclude?: string[]; index: number; urlTemplate?: string },
): ParsedDoc {
  const lines: string[] = [];
  const exclude = new Set((opts.exclude ?? []).map((s) => s.toLowerCase()));
  // Nested objects become readable lines ("Address city: Lahore"), lists become comma lists
  const walk = (obj: Record<string, unknown>, prefix: string, depth: number) => {
    for (const [k, v] of Object.entries(obj)) {
      if (SECRET_FIELD.test(k) || exclude.has(k.toLowerCase())) continue;
      const label = prefix ? `${prefix} ${humanize(k).toLowerCase()}` : humanize(k);
      if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date) && !Buffer.isBuffer(v) && !(v as { toHexString?: unknown }).toHexString && depth < 3) {
        walk(v as Record<string, unknown>, label, depth + 1);
        continue;
      }
      if (Array.isArray(v)) {
        if (!v.length) continue;
        if (v.every((x) => x === null || typeof x !== "object")) {
          lines.push(`${label}: ${v.filter((x) => x !== null && x !== "").slice(0, 50).join(", ")}`);
        } else {
          v.slice(0, 10).forEach((item, i) => {
            const parts = Object.entries(asObject(item))
              .filter(([ik]) => !SECRET_FIELD.test(ik))
              .map(([ik, iv]) => `${humanize(ik).toLowerCase()}: ${formatValue(iv)}`)
              .filter((x) => !x.endsWith(": "));
            if (parts.length) lines.push(`${label} ${i + 1}: ${parts.join("; ")}`);
          });
        }
        continue;
      }
      const val = formatValue(v);
      if (val === "") continue;
      lines.push(`${label}: ${val}`);
    }
  };
  walk(record, "", 0);
  const idKey = opts.idField && record[opts.idField] !== undefined ? opts.idField : ["id", "_id", "uuid", "slug"].find((k) => record[k] !== undefined);
  const id = idKey ? formatValue(record[idKey]) : `row-${opts.index}`;
  const tKey = TITLE_FIELDS.find((k) => typeof record[k] === "string" || typeof record[k] === "number");
  const name = tKey ? formatValue(record[tKey]) : id;
  const title = `${humanize(opts.collection)}: ${name}`.slice(0, 120);
  // A record's own link is used when there's no template
  const ownUrl = ["url", "link", "permalink", "href", "web_url", "html_url"].map((k) => record[k]).find((v) => typeof v === "string" && /^https?:\/\//.test(v)) as string | undefined;
  const url = opts.urlTemplate ? opts.urlTemplate.replace(/\{(\w+)\}/g, (_, f) => encodeURIComponent(formatValue(record[f]))) : (ownUrl ?? null);
  return { externalId: `${opts.collection}:${id}`, title, url, nodes: [{ title, content: lines.join("\n"), children: [] }] };
}

const asObject = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : { value: v });

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (Buffer.isBuffer(v)) return "";
  if (typeof v === "object") {
    const s = (v as { toHexString?: () => string }).toHexString?.();
    if (s) return s;
    const j = JSON.stringify(v);
    return j.length > 600 ? j.slice(0, 600) + "…" : j;
  }
  const s = String(v);
  return s.length > 2000 ? s.slice(0, 2000) + "…" : s;
}

const humanize = (k: string) =>
  k
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^\w/, (c) => c.toUpperCase());
