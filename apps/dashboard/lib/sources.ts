import fs from "node:fs/promises";
import path from "node:path";
import { q } from "./db";
import { HttpError } from "./http";
import { newId } from "./ids";
import { enqueue, processSource } from "./rag/ingest";
import { uploadDir } from "./rag/loaders";
import type { ProjectRow, SourceType } from "./types";

export const MAX_FILE_MB = 25;
const FILE_EXT = /\.(pdf|docx|md|markdown|txt|text|html?|csv|json)$/i;

export async function saveUpload(project: ProjectRow, file: File, opts: { conversationId?: string | null; wait?: boolean } = {}) {
  if (!file || typeof file.arrayBuffer !== "function") throw new HttpError(400, "No file received");
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new HttpError(413, `${file.name} is larger than ${MAX_FILE_MB} MB`);
  if (!FILE_EXT.test(file.name)) throw new HttpError(415, `${file.name}: use PDF, Word (.docx), Markdown, text, HTML, CSV or JSON`);
  const id = newId("src");
  const storedName = file.name.replace(/[^\w.\- ]+/g, "_").slice(-120);
  const bytes = Buffer.from(await file.arrayBuffer());
  await fs.mkdir(uploadDir(id), { recursive: true });
  await fs.writeFile(path.join(uploadDir(id), storedName), bytes);
  await q("insert into sources (id, project_id, conversation_id, type, name, config, file_b64) values ($1,$2,$3,'file',$4,$5,$6)", [
    id,
    project.id,
    opts.conversationId ?? null,
    file.name,
    JSON.stringify({ fileName: file.name, storedName, size: file.size }),
    bytes.toString("base64"),
  ]);
  if (opts.wait) await processSource(id);
  else await enqueue(id);
  return id;
}

export async function createSource(
  project: ProjectRow,
  input: { type: SourceType; name?: string; config: Record<string, unknown>; syncIntervalMinutes?: number },
) {
  const c = input.config ?? {};
  let name = input.name?.trim() || "";
  switch (input.type) {
    case "text":
      if (!String(c.text ?? "").trim()) throw new HttpError(400, "Write some text first");
      name ||= String(c.text).trim().split("\n")[0].replace(/^#+\s*/, "").slice(0, 80) || "Text snippet";
      break;
    case "website":
    case "api": {
      const url = String(c.url ?? "").trim();
      try {
        const u = new URL(url);
        if (!/^https?:$/.test(u.protocol)) throw new Error();
        name ||= input.type === "website" ? u.host : `${u.host}${u.pathname}`;
      } catch {
        throw new HttpError(400, "Enter a full address starting with https://");
      }
      c.url = url;
      break;
    }
    case "postgres":
    case "mysql":
    case "mongodb": {
      const conn = String(c.connectionString ?? "").trim();
      if (!conn) throw new HttpError(400, "Add a connection string");
      try {
        const u = new URL(conn);
        name ||= `${u.hostname}${u.pathname.length > 1 ? u.pathname : ""} (${input.type})`;
      } catch {
        name ||= input.type;
      }
      break;
    }
    default:
      throw new HttpError(400, "Unknown source type");
  }
  const id = newId("src");
  const interval = Math.max(0, Math.min(Number(input.syncIntervalMinutes ?? 0), 60 * 24 * 7));
  await q("insert into sources (id, project_id, type, name, config, sync_interval_minutes) values ($1,$2,$3,$4,$5,$6)", [
    id,
    project.id,
    input.type,
    name.slice(0, 200),
    JSON.stringify(c),
    interval,
  ]);
  await enqueue(id);
  return id;
}

/** Hide database passwords and API tokens when sending a source to the browser */
export function redactConfig(type: string, config: Record<string, unknown>) {
  const c = { ...config };
  if (typeof c.connectionString === "string") c.connectionString = c.connectionString.replace(/\/\/([^:/@]+):([^@]+)@/, "//$1:••••@");
  if (c.authHeader) c.authHeader = "••••";
  if (type === "text" && typeof c.text === "string") c.preview = c.text.slice(0, 300);
  delete c.text;
  return c;
}
