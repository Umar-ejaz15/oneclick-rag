import fs from "node:fs";
import path from "node:path";
import { SCHEMA } from "./schema";

export type Db = {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<void>;
  kind: "pglite" | "postgres";
};

export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "data"));

const g = globalThis as unknown as { __ocrDb?: Promise<Db> };

async function open(): Promise<Db> {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  let db: Db;
  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
    db = {
      kind: "postgres",
      query: (sql, params) => pool.query(sql, params as unknown[]) as never,
      exec: async (sql) => {
        await pool.query(sql);
      },
    };
  } else {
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
