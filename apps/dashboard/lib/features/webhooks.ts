import { createHmac } from "node:crypto";
import { q } from "../db";
import { newId } from "../ids";
import type { ProjectRow, WebhookEvent } from "../types";

type Payload = Record<string, unknown>;

function later(task: () => Promise<unknown>) {
  // Run after the response on serverless hosts; plain background promise elsewhere
  import("next/server")
    .then(({ after }) => after(task))
    .catch(() => void task().catch(() => {}));
}

export function sign(secret: string, body: string) {
  return "sha256=" + createHmac("sha256", secret || "oneclick").update(body).digest("hex");
}

/** Blocks webhooks to private networks in production, so they can't be used to probe the server's own network */
function privateTarget(url: string) {
  if (process.env.NODE_ENV !== "production" || process.env.ALLOW_PRIVATE_WEBHOOKS === "1") return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return "The webhook URL isn't valid";
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return "Webhook URLs must start with https://";
  const h = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(h) || (h.includes(":") && (h === "::1" || /^f[cd]/.test(h))))
    return "Webhooks can't point to a private network address";
  return null;
}

export async function deliver(project: ProjectRow, event: WebhookEvent | "ping", data: Payload) {
  const { webhookUrl, webhookSecret } = project.settings.integrations;
  if (!webhookUrl) return { ok: false, status: 0, error: "No webhook URL" };
  const blocked = privateTarget(webhookUrl);
  if (blocked) return { ok: false, status: 0, error: blocked };
  const body = JSON.stringify({ event, projectId: project.id, project: project.name, createdAt: new Date().toISOString(), data });
  const t0 = Date.now();
  let status = 0;
  let error: string | null = null;
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "OneClick-RAG-Webhooks/1.3", "x-oneclick-event": event, "x-oneclick-signature": sign(webhookSecret, body) },
      body,
      signal: AbortSignal.timeout(8000),
      redirect: "manual",
    });
    status = res.status;
    if (!res.ok) error = `Responded ${res.status}`;
  } catch (e) {
    error = (e as Error).message.slice(0, 200);
  }
  const ok = !error;
  await q("insert into webhook_deliveries (id, project_id, event, url, status, ok, error, ms) values ($1,$2,$3,$4,$5,$6,$7,$8)", [
    newId("whd"),
    project.id,
    event,
    webhookUrl,
    status || null,
    ok,
    error,
    Date.now() - t0,
  ]).catch(() => {});
  return { ok, status, error };
}

/** Fire and forget. Only sends events the project subscribed to */
export function emit(project: ProjectRow, event: WebhookEvent, data: Payload) {
  const s = project.settings.integrations;
  if (!s.webhookUrl || !s.events.includes(event)) return;
  later(() => deliver(project, event, data));
}
