import { NextResponse } from "next/server";
import { getUser } from "./auth";
import { getProjectByPublicKey, getProjectBySecretKey, getProjectForUser } from "./projects";
import type { ProjectRow } from "./types";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const json = (data: unknown, init?: ResponseInit) => NextResponse.json(data, init);

/** Wrap a route handler: turns thrown HttpErrors into JSON responses */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, { status: e.status });
      console.error("[oneclick-rag]", e);
      return json({ error: (e as Error).message || "Server error" }, { status: 500 });
    }
  };
}

export async function requireUser() {
  const user = await getUser();
  if (!user) throw new HttpError(401, "Please log in");
  return user;
}

export async function requireProject(projectId: string) {
  const user = await requireUser();
  const project = await getProjectForUser(projectId, user.id);
  if (!project) throw new HttpError(404, "Project not found");
  return { user, project };
}

/* ---------- Public API (used by the npm component and the script tag) ---------- */

export function corsHeaders(origin: string | null): Record<string, string> {
  return {
    "access-control-allow-origin": origin || "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, x-api-key, authorization",
    "access-control-max-age": "86400",
    vary: "origin",
  };
}

export const preflight = (req: Request) => new Response(null, { status: 204, headers: corsHeaders(req.headers.get("origin")) });

function originAllowed(project: ProjectRow, req: Request) {
  const origin = req.headers.get("origin");
  const allowed = project.settings.security.allowedDomains.map((d) => d.trim().toLowerCase()).filter(Boolean);
  if (!origin || !allowed.length) return true;
  const self = new URL(req.url).origin;
  if (origin === self) return true;
  // Apps: Electron (file://, app://), Capacitor/Ionic, Tauri, browser extensions and sandboxed WebViews send
  // "null" or a non-web scheme. Native Android/iOS/React Native requests send no origin and pass above.
  if (origin === "null" || !/^https?:\/\//i.test(origin)) return project.settings.security.allowApps !== false;
  let host = "";
  try {
    host = new URL(origin).hostname.toLowerCase();
  } catch {
    return false;
  }
  return allowed.some((d) => {
    const clean = d.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "");
    return clean.startsWith("*.") ? host.endsWith(clean.slice(1)) : host === clean;
  });
}

export async function publicProject(req: Request) {
  const key = req.headers.get("x-api-key") || new URL(req.url).searchParams.get("key") || "";
  if (!key.startsWith("pk_")) throw new HttpError(401, "Missing public key. Pass apiKey=\"pk_...\" from the Install page.");
  const project = await getProjectByPublicKey(key);
  if (!project) throw new HttpError(401, "That public key doesn't match any project.");
  if (!originAllowed(project, req)) {
    const o = req.headers.get("origin") || "";
    throw new HttpError(403, o === "null" || !/^https?:\/\//i.test(o)
      ? "Apps are turned off for this project. Turn on \"Allow mobile and desktop apps\" in Settings."
      : "This website isn't in the project's allowed domains.");
  }
  return project;
}

export async function secretProject(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const key = auth.replace(/^Bearer\s+/i, "") || req.headers.get("x-api-key") || "";
  if (!key.startsWith("sk_")) throw new HttpError(401, "Send your secret key as: Authorization: Bearer sk_...");
  const project = await getProjectBySecretKey(key);
  if (!project) throw new HttpError(401, "Invalid secret key");
  return project;
}

/** Public endpoints: CORS on every response, including errors */
export function publicHandler(fn: (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    const headers = corsHeaders(req.headers.get("origin"));
    let res: Response;
    try {
      res = await fn(req, ctx);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (!(e instanceof HttpError)) console.error("[oneclick-rag]", e);
      res = Response.json({ error: (e as Error).message || "Server error" }, { status });
    }
    for (const [k, v] of Object.entries(headers)) res.headers.set(k, v);
    return res;
  };
}

/* ---------- Simple in-memory rate limit ---------- */
const g = globalThis as unknown as { __ocrRate?: Map<string, { n: number; reset: number }> };
const buckets = (g.__ocrRate ??= new Map());

export function rateLimit(key: string, perMinute: number) {
  if (perMinute <= 0) return;
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { n: 1, reset: now + 60_000 });
    return;
  }
  if (++b.n > perMinute) throw new HttpError(429, "Too many messages. Please wait a minute and try again.");
}

export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
