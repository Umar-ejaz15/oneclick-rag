import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SCHEMA } from "./schema";

export type Db = {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<void>;
  kind: "pglite" | "postgres" | "neon";
};

/** Uploads, the local search model and (without a database URL) the embedded database live here */
export const DATA_DIR = path.resolve(
  process.env.DATA_DIR ||
    (process.env.VERCEL ? path.join(os.tmpdir(), "oneclick-data") : path.join(/* turbopackIgnore: true */ process.cwd(), "data")),
);

const g = globalThis as unknown as { __ocrDb?: Promise<Db> };

const isNeon = (url: string) => /\.neon\.tech(:\d+)?\//.test(url) || process.env.DB_DRIVER === "neon";

/** Split the schema into single statements (the Neon HTTP endpoint runs one at a time) */
const statements = (sql: string) =>
  sql
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  let db: Db;
  if (url && isNeon(url) && process.env.DB_DRIVER !== "pg") {
    // Neon's serverless driver: queries over HTTPS, no connection to keep open.
    // Works on Vercel functions, long-running servers, and networks that block port 5432.
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url, { fullResults: true });
    db = {
      kind: "neon",
      query: async (text, params) => (await sql.query(text, (params ?? []) as unknown[])) as never,
      exec: async (text) => {
        for (const s of statements(text)) await sql.query(s);
      },
    };
  } else if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 10 });
    db = {
      kind: "postgres",
      query: (sql, params) => pool.query(sql, params as unknown[]) as never,
      exec: async (sql) => {
        await pool.query(sql);
      },
    };
  } else {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const { PGlite } = await import("@electric-sql/pglite");
    const { vector } = await import("@electric-sql/pglite-pgvector");
    const pg = await PGlite.create({ dataDir: path.join(DATA_DIR, "pglite"), extensions: { vector } });
    db = {
      kind: "pglite",
      query: (sql, params) => pg.query(sql, params as unknown[]) as never,
      exec: async (sql) => {
        await pg.exec(sql);
      },
    };
  }
  await db.exec(SCHEMA);
  return db;
}

export function getDb(): Promise<Db> {
  if (!g.__ocrDb) {
    g.__ocrDb = open().catch((e) => {
      g.__ocrDb = undefined;
      throw e;
    });
  }
  return g.__ocrDb;
}

export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const db = await getDb();
  return (await db.query<T>(sql, params)).rows;
}

export async function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(sql, params);
  return rows[0] ?? null;
}

export const toVector = (v: number[]) => `[${v.map((x) => (Number.isFinite(x) ? x.toFixed(6) : "0")).join(",")}]`;

/** A stable secret derived from the database URL, for hosts without a persistent disk */
export const derivedSecret = () =>
  process.env.DATABASE_URL ? crypto.createHash("sha256").update(`oneclick-rag:${process.env.DATABASE_URL}`).digest("hex") : null;
