import fs from "node:fs/promises";
import path from "node:path";
import { DATA_DIR } from "../db";
import type { SourceRow } from "../types";
import { parseCsv, parseDocx, parseHtml, parseMarkdown, parsePdf, recordToDoc, type ParsedDoc } from "./parse";

export const uploadDir = (sourceId: string) => path.join(DATA_DIR, "uploads", sourceId);

type Report = (msg: string) => Promise<void> | void;

/** Turn any source into parsed documents. Sync-style sources return every item each time */
export async function loadSource(source: SourceRow, report: Report): Promise<ParsedDoc[]> {
  const c = source.config as Record<string, unknown>;
  switch (source.type) {
    case "text": {
      const p = parseMarkdown(String(c.text ?? ""), source.name);
      return [{ externalId: "text", title: source.name || p.title, nodes: p.nodes }];
    }
    case "file":
      return loadFile(source);
    case "website":
      return crawl(String(c.url), Number(c.maxPages ?? 25), report, (c.includePath as string) || "");
    case "api":
      return loadApi(c, report);
    case "postgres":
    case "mysql":
    case "mongodb":
      return loadDatabase(source.type, c, report);
    default:
      throw new Error(`Unknown source type ${source.type}`);
  }
}

async function loadFile(source: SourceRow): Promise<ParsedDoc[]> {
  const c = source.config as { fileName: string; storedName: string };
  // Disk first; the database copy covers hosts whose disk is wiped (Vercel)
  const buf = await fs.readFile(path.join(uploadDir(source.id), c.storedName)).catch(() => {
    if (source.file_b64) return Buffer.from(source.file_b64, "base64");
    throw new Error("The uploaded file is missing. Upload it again.");
  });
  return parseFileBuffer(buf, c.fileName);
}

export async function parseFileBuffer(buf: Buffer, fileName: string): Promise<ParsedDoc[]> {
  const ext = path.extname(fileName).toLowerCase();
  const base = path.basename(fileName, ext).replace(/[_-]+/g, " ");
  if (ext === ".pdf") {
    const p = await parsePdf(buf, base);
    return [{ externalId: fileName, title: p.title, nodes: p.nodes }];
  }
  if (ext === ".docx") {
    const p = await parseDocx(buf, base);
    return [{ externalId: fileName, title: p.title, nodes: p.nodes }];
  }
  const text = buf.toString("utf8");
  if (ext === ".html" || ext === ".htm") {
    const p = parseHtml(text);
    return [{ externalId: fileName, title: p.title, nodes: p.nodes }];
  }
  if (ext === ".csv") {
    const rows = parseCsv(text).slice(0, 5000);
    const docs = rows.map((r, i) => recordToDoc(r, { collection: base, index: i + 1 }));
    return [{ externalId: fileName, title: base, nodes: docs.map((d) => d.nodes[0]) }];
  }
  if (ext === ".json") {
    const data = JSON.parse(text);
    const arr = findArray(data);
    if (arr) {
      const docs = arr.slice(0, 5000).map((r, i) => recordToDoc(asRecord(r), { collection: base, index: i + 1 }));
      return [{ externalId: fileName, title: base, nodes: docs.map((d) => d.nodes[0]) }];
    }
    return [{ externalId: fileName, title: base, nodes: [{ title: base, content: JSON.stringify(data, null, 2), children: [] }] }];
  }
  if ([".md", ".markdown", ".txt", ".text", ".rst", ""].includes(ext) || isProbablyText(buf)) {
    const p = parseMarkdown(text, base);
    return [{ externalId: fileName, title: p.title, nodes: p.nodes }];
  }
  throw new Error(`${ext} files aren't supported yet. Use PDF, Word (.docx), Markdown, text, HTML, CSV or JSON.`);
}

const isProbablyText = (b: Buffer) => !b.subarray(0, 2000).includes(0);

/* ---------------- Website crawler ---------------- */

const UA = "Mozilla/5.0 (compatible; OneClickRAG-Bot/1.0; +knowledge sync)";
const AUTH_HOST = /clerk\.|clerk\.accounts\.dev|auth0\.com|okta\.com|login\.|signin\.|accounts\.google\.com|\/sign-?in|\/login/i;

/** Plain-language reason for a network failure, instead of "fetch failed" */
export function explainFetchError(e: unknown, url: string): string {
  const err = e as Error & { cause?: { code?: string; message?: string } };
  const code = err.cause?.code ?? "";
  const msg = `${err.message} ${err.cause?.message ?? ""}`;
  const host = (() => {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  })();
  if (/ENOTFOUND|EAI_AGAIN/.test(code)) return `${host} doesn't exist or can't be found. Check the address.`;
  if (/ECONNREFUSED/.test(code)) return `${host} refused the connection. Is the site online?`;
  if (/CERT|SSL|TLS/i.test(code + msg)) return `${host} has an SSL certificate problem.`;
  if (/timeout|aborted/i.test(msg) || err.name === "TimeoutError") return `${host} took too long to answer.`;
  if (/redirect/i.test(msg)) return `${host} keeps redirecting (usually a sign-in page). Make the pages public, or add the content as files or text instead.`;
  return err.message;
}

/**
 * Fetch a page like a browser would: keeps cookies across redirects and follows them itself, so
 * sign-in handshakes (Clerk, Auth0…) that bounce between domains don't loop forever.
 * If a page sends us to a sign-in service, it retries once as a non-browser request, which such
 * middleware lets through for public pages.
 */
async function fetchText(url: string, timeoutMs = 15000) {
  const attempt = async (accept: string): Promise<{ authRedirect: string } | { text: string; type: string; finalUrl: string }> => {
    const jar = new Map<string, string>();
    let current = url;
    for (let hop = 0; hop < 8; hop++) {
      const res = await fetch(current, {
        headers: { "user-agent": UA, accept, ...(jar.size ? { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") } : {}) },
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      });
      for (const c of res.headers.getSetCookie?.() ?? []) {
        const [pair] = c.split(";");
        const i = pair.indexOf("=");
        if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
      }
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        const next = new URL(res.headers.get("location")!, current).toString();
        if (AUTH_HOST.test(next)) return { authRedirect: next };
        current = next;
        continue;
      }
      if (!res.ok) throw new Error(`${current} returned ${res.status}${res.status === 401 || res.status === 403 ? " (the page needs a login or blocks bots)" : ""}`);
      return { text: await res.text(), type: res.headers.get("content-type") ?? "", finalUrl: current };
    }
    throw new Error("too many redirects");
  };
  try {
    let r = await attempt("text/html,application/xhtml+xml,application/xml,text/plain,*/*");
    if ("authRedirect" in r) r = await attempt("*/*");
    if ("authRedirect" in r) throw new Error(`redirects to a sign-in page (${new URL(String(r.authRedirect)).host})`);
    return r as { text: string; type: string; finalUrl: string };
  } catch (e) {
    throw new Error(explainFetchError(e, url));
  }
}

function normalizeUrl(href: string, base: string): string | null {
  try {
    const u = new URL(href, base);
    if (!/^https?:$/.test(u.protocol)) return null;
    u.hash = "";
    if (u.pathname !== "/" && u.pathname.endsWith("/")) u.pathname = u.pathname.slice(0, -1);
    return u.toString();
  } catch {
    return null;
  }
}

const SKIP_EXT = /\.(png|jpe?g|gif|svg|webp|ico|css|js|mjs|zip|rar|7z|mp4|mp3|wav|woff2?|ttf|eot|exe|dmg|pdf|docx?|xlsx?|pptx?)$/i;

export async function crawl(startUrl: string, maxPages: number, report: Report, includePath = ""): Promise<ParsedDoc[]> {
  const start = normalizeUrl(startUrl, startUrl);
  if (!start) throw new Error("That website address isn't valid. Include https://");
  const origin = new URL(start).origin;
  const limit = Math.max(1, Math.min(maxPages || 25, 500));
  const queue: string[] = [start];
  const seen = new Set<string>([start]);

  // A sitemap gives us the full page list up front when the site has one
  try {
    const sm = await fetchText(`${origin}/sitemap.xml`, 8000);
    if (sm.text.includes("<loc>")) {
      for (const m of sm.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
        const u = normalizeUrl(m[1], origin);
        if (u && u.startsWith(origin) && !seen.has(u) && !u.endsWith(".xml")) {
          seen.add(u);
          queue.push(u);
        }
      }
    }
  } catch {
    /* no sitemap */
  }

  const docs: ParsedDoc[] = [];
  const failures: string[] = [];
  while (queue.length && docs.length < limit) {
    const url = queue.shift()!;
    if (includePath && !new URL(url).pathname.startsWith(includePath) && url !== start) continue;
    try {
      const page = await fetchText(url);
      if (!page.type.includes("html") && !page.type.includes("text/plain")) continue;
      const parsed = page.type.includes("html") ? parseHtml(page.text, url) : { ...parseMarkdown(page.text, url), links: [] };
      if (parsed.nodes.length) docs.push({ externalId: url, title: parsed.title, url, nodes: parsed.nodes });
      for (const href of parsed.links) {
        const u = normalizeUrl(href, page.finalUrl);
        if (!u || !u.startsWith(origin) || seen.has(u) || SKIP_EXT.test(new URL(u).pathname)) continue;
        seen.add(u);
        queue.push(u);
      }
      await report(`Read ${docs.length} of up to ${limit} pages`);
    } catch (e) {
      failures.push(url);
      if (url === start && !docs.length && queue.length <= 1) throw new Error(`Couldn't open ${url}. ${(e as Error).message}`);
    }
  }
  if (!docs.length) throw new Error(`No readable pages found at ${start}${failures.length ? ` (${failures.length} failed)` : ""}`);
  return docs;
}

/* ---------------- JSON API ---------------- */

function findArray(data: unknown, pathStr?: string): unknown[] | null {
  if (pathStr) {
    let cur: unknown = data;
    for (const k of pathStr.split(".").filter(Boolean)) cur = (cur as Record<string, unknown>)?.[k];
    return Array.isArray(cur) ? cur : null;
  }
  // Breadth-first: the first non-empty list of objects, up to 3 levels deep ({ data: { items: [...] } })
  let level: unknown[] = [data];
  for (let depth = 0; depth < 4 && level.length; depth++) {
    const next: unknown[] = [];
    for (const v of level) {
      if (Array.isArray(v) && v.length && typeof v[0] === "object") return v;
      if (v && typeof v === "object" && !Array.isArray(v)) next.push(...Object.values(v));
    }
    level = next;
  }
  return Array.isArray(data) ? data : null;
}

const asRecord = (r: unknown): Record<string, unknown> => (r && typeof r === "object" ? (r as Record<string, unknown>) : { value: r });

const get = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((cur, k) => (cur && typeof cur === "object" ? (cur as Record<string, unknown>)[k] : undefined), o);
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null);

/**
 * Where the next page is, for the common API styles:
 * a "next" link in the body or Link header, page/total_pages, or skip/limit/total (offset).
 */
function nextPageUrl(current: string, data: unknown, res: Response, got: number): string | null {
  // 1. An explicit next link
  for (const p of ["next", "links.next", "next_page_url", "nextPage", "meta.next", "paging.next", "pagination.next", "_links.next.href", "info.next"]) {
    const v = get(data, p);
    if (typeof v === "string" && v) return new URL(v, current).toString();
  }
  const link = res.headers.get("link");
  const m = link?.match(/<([^>]+)>\s*;\s*rel="?next"?/i);
  if (m) return new URL(m[1], current).toString();
  const u = new URL(current);
  // 2. Offset style: { total, skip, limit } or { total, offset, limit }
  const total = num(get(data, "total") ?? get(data, "count") ?? get(data, "meta.total") ?? get(data, "pagination.total"));
  const skip = num(get(data, "skip") ?? get(data, "offset") ?? get(data, "meta.offset"));
  const limit = num(get(data, "limit") ?? get(data, "meta.limit")) ?? got;
  if (total !== null && skip !== null && limit) {
    const next = skip + limit;
    if (next >= total || got === 0) return null;
    u.searchParams.set(get(data, "offset") !== undefined ? "offset" : "skip", String(next));
    u.searchParams.set("limit", String(limit));
    return u.toString();
  }
  // 3. Page style: { page, total_pages } / { current_page, last_page } / { meta: { page, pages } }
  const page = num(get(data, "page") ?? get(data, "current_page") ?? get(data, "meta.page") ?? get(data, "meta.current_page") ?? get(data, "pagination.page"));
  const pages = num(get(data, "total_pages") ?? get(data, "totalPages") ?? get(data, "last_page") ?? get(data, "meta.pages") ?? get(data, "meta.total_pages") ?? get(data, "meta.last_page") ?? get(data, "pagination.pages"));
  if (page !== null && pages !== null) {
    if (page >= pages || got === 0) return null;
    u.searchParams.set(get(data, "current_page") !== undefined || get(data, "meta.current_page") !== undefined ? "page" : "page", String(page + 1));
    return u.toString();
  }
  return null;
}

async function loadApi(c: Record<string, unknown>, report: Report): Promise<ParsedDoc[]> {
  const url = String(c.url ?? "");
  if (!/^https?:\/\//.test(url)) throw new Error("API address must start with http:// or https://");
  const headers: Record<string, string> = { accept: "application/json", "user-agent": UA };
  if (c.authHeader) headers.authorization = String(c.authHeader);
  const maxRecords = Math.max(1, Math.min(Number(c.maxRecords ?? 5000), 20000));
  const records: unknown[] = [];
  const seenPages = new Set<string>();
  let current: string | null = url;
  let pages = 0;
  while (current && !seenPages.has(current) && pages < 50 && records.length < maxRecords) {
    seenPages.add(current);
    let res: Response;
    try {
      res = await fetch(current, { headers, signal: AbortSignal.timeout(20000) });
    } catch (e) {
      throw new Error(explainFetchError(e, current));
    }
    if (!res.ok) {
      if (pages > 0) break; // keep what we have if a later page fails
      throw new Error(`The API returned ${res.status}${res.status === 401 || res.status === 403 ? ": it needs a login. Add the Authorization header under More options." : ""}`);
    }
    const ctype = res.headers.get("content-type") ?? "";
    const data = await res.json().catch(() => {
      throw new Error(ctype.includes("html") ? "That address returns a web page, not JSON. Add it as a Website instead." : "The response isn't valid JSON.");
    });
    const arr = findArray(data, (c.dataPath as string) || undefined);
    if (!arr) {
      if (pages > 0) break;
      throw new Error("Couldn't find a list of records in the response. Set the data path under More options, e.g. data.items");
    }
    records.push(...arr);
    pages++;
    await report(`Fetched ${records.length} records${pages > 1 ? ` from ${pages} pages` : ""}`);
    current = arr.length ? nextPageUrl(current, data, res, arr.length) : null;
  }
  const collection = String(c.collection || new URL(url).pathname.split("/").filter(Boolean).pop() || "records");
  return records.slice(0, maxRecords).map((r, i) =>
    recordToDoc(asRecord(r), {
      collection,
      index: i + 1,
      idField: (c.idField as string) || undefined,
      urlTemplate: (c.urlTemplate as string) || undefined,
      exclude: splitList(c.excludeFields),
    }),
  );
}

const splitList = (v: unknown) =>
  String(v ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

/* ---------------- Databases ---------------- */

async function loadDatabase(kind: "postgres" | "mysql" | "mongodb", c: Record<string, unknown>, report: Report): Promise<ParsedDoc[]> {
  const conn = String(c.connectionString ?? "");
  if (!conn) throw new Error("Add a connection string");
  const wanted = splitList(c.tables);
  const exclude = splitList(c.excludeFields);
  const maxRows = Math.max(1, Math.min(Number(c.maxRows ?? 2000), 50000));
  const docs: ParsedDoc[] = [];
  const urlTemplate = (c.urlTemplate as string) || undefined;

  if (kind === "postgres") {
    const { Client } = await import("pg");
    const client = new Client({ connectionString: conn, ssl: c.ssl ? { rejectUnauthorized: false } : undefined, connectionTimeoutMillis: 10000 });
    await client.connect();
    try {
      const tables = wanted.length
        ? wanted
        : (
            await client.query(
              "select table_schema || '.' || table_name as t from information_schema.tables where table_type='BASE TABLE' and table_schema not in ('pg_catalog','information_schema') order by 1 limit 30",
            )
          ).rows.map((r: { t: string }) => r.t);
      for (const t of tables) {
        const [schema, table] = t.includes(".") ? t.split(".") : ["public", t];
        const pk = await client.query(
          `select a.attname from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum = any(i.indkey) where i.indrelid = $1::regclass and i.indisprimary limit 1`,
          [`"${schema}"."${table}"`],
        );
        const rows = (await client.query(`select * from "${schema.replace(/"/g, "")}"."${table.replace(/"/g, "")}" limit ${maxRows}`)).rows;
        rows.forEach((r, i) => docs.push(recordToDoc(r, { collection: table, index: i + 1, idField: pk.rows[0]?.attname, exclude, urlTemplate })));
        await report(`Read ${t}: ${rows.length} rows`);
      }
    } finally {
      await client.end();
    }
  } else if (kind === "mysql") {
    const mysql = await import("mysql2/promise");
    const db = await mysql.createConnection({ uri: conn, connectTimeout: 10000 });
    try {
      const tables = wanted.length ? wanted : ((await db.query("SHOW TABLES"))[0] as Record<string, string>[]).map((r) => Object.values(r)[0]).slice(0, 30);
      for (const t of tables) {
        const [keys] = await db.query(`SHOW KEYS FROM \`${t.replace(/`/g, "")}\` WHERE Key_name = 'PRIMARY'`);
        const pkCol = (keys as { Column_name: string }[])[0]?.Column_name;
        const [rows] = await db.query(`SELECT * FROM \`${t.replace(/`/g, "")}\` LIMIT ${maxRows}`);
        (rows as Record<string, unknown>[]).forEach((r, i) => docs.push(recordToDoc(r, { collection: t, index: i + 1, idField: pkCol, exclude, urlTemplate })));
        await report(`Read ${t}: ${(rows as unknown[]).length} rows`);
      }
    } finally {
      await db.end();
    }
  } else {
    const { MongoClient } = await import("mongodb");
    const client = new MongoClient(conn, { serverSelectionTimeoutMS: 10000 });
    await client.connect();
    try {
      const db = client.db((c.database as string) || undefined);
      const cols = wanted.length ? wanted : (await db.listCollections({}, { nameOnly: true }).toArray()).map((x) => x.name).filter((n) => !n.startsWith("system.")).slice(0, 30);
      for (const name of cols) {
        const rows = await db.collection(name).find({}).limit(maxRows).toArray();
        rows.forEach((r, i) => docs.push(recordToDoc(r as Record<string, unknown>, { collection: name, index: i + 1, idField: "_id", exclude, urlTemplate })));
        await report(`Read ${name}: ${rows.length} documents`);
      }
    } finally {
      await client.close();
    }
  }
  if (!docs.length) throw new Error("Connected, but found no rows to index");
  return docs;
}
