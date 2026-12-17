import { clientIp, HttpError, preflight, publicHandler, publicProject, rateLimit } from "@/lib/http";
import { chatStream } from "@/lib/rag/chat";
import type { Strategy } from "@/lib/types";

export const OPTIONS = preflight;
export const dynamic = "force-dynamic";

const STRATEGIES: Strategy[] = ["smart", "full-context", "tree", "hybrid", "vector", "keyword"];

export const POST = publicHandler(async (req) => {
  const project = await publicProject(req);
  rateLimit(`${project.id}:${clientIp(req)}`, project.settings.security.rateLimitPerMinute);
  const body = (await req.json().catch(() => ({}))) as {
    message?: string;
    conversationId?: string;
    visitorId?: string;
    metadata?: Record<string, unknown>;
    strategy?: Strategy;
  };
  const message = String(body.message ?? "").trim();
  if (!message) throw new HttpError(400, "Message is empty");
  if (message.length > 4000) throw new HttpError(400, "Message is too long (4,000 characters max)");
  if (!body.conversationId) throw new HttpError(400, "conversationId is required");
  const stream = chatStream(project, {
    message,
    conversationId: body.conversationId,
    visitorId: body.visitorId,
    metadata: body.metadata && typeof body.metadata === "object" ? body.metadata : undefined,
    origin: req.headers.get("origin"),
    strategy: body.strategy && STRATEGIES.includes(body.strategy) ? body.strategy : undefined,
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", connection: "keep-alive", "x-accel-buffering": "no" },
  });
});

/** Indexing runs after the response; give it time on serverless hosts */
export const maxDuration = 300;
