import { one, q } from "../db";
import { newId } from "../ids";
import type { ProjectRow, Strategy } from "../types";
import { groundingScore } from "../features/grounding";
import { redactText } from "../features/pii";
import { matchQa } from "../features/qa";
import { emit } from "../features/webhooks";
import { citedIndexes, generate, toPublicSources } from "./answer";
import { getLlm, type ChatMsg } from "./llm";
import { retrieve } from "./retrieve";

export type ChatInput = {
  message: string;
  conversationId: string;
  visitorId?: string;
  metadata?: Record<string, unknown>;
  origin?: string | null;
  strategy?: Strategy;
};

const VALID_ID = /^[A-Za-z0-9_-]{6,64}$/;

export async function ensureConversation(project: ProjectRow, input: { conversationId: string; visitorId?: string; origin?: string | null; metadata?: Record<string, unknown>; title?: string }) {
  if (!VALID_ID.test(input.conversationId)) throw new Error("Invalid conversation id");
  const existing = await one<{ project_id: string }>("select project_id from conversations where id=$1", [input.conversationId]);
  if (existing && existing.project_id !== project.id) throw new Error("Invalid conversation id");
  if (!existing) {
    await q(
      "insert into conversations (id, project_id, visitor_id, origin, title, metadata) values ($1,$2,$3,$4,$5,$6) on conflict (id) do nothing",
      [input.conversationId, project.id, input.visitorId ?? null, input.origin ?? null, input.title?.slice(0, 120) ?? null, JSON.stringify(input.metadata ?? {})],
    );
  }
}

type ConvState = { status: string; lead: unknown };

/** What the widget should offer after this answer */
async function nextSteps(project: ProjectRow, conversationId: string, conv: ConvState, answered: boolean) {
  const out: { offerHandoff?: boolean; askLead?: boolean } = {};
  const h = project.settings.handoff;
  if (h.enabled && h.offerOnFallback && !answered) out.offerHandoff = true;
  const l = project.settings.leads;
  if (!conv.lead && l.mode !== "off") {
    if (l.mode === "fallback" && !answered) out.askLead = true;
    if (l.mode === "after") {
      const n = await one<{ n: number }>("select count(*)::int as n from messages where conversation_id=$1 and role='assistant'", [conversationId]);
      if ((n?.n ?? 0) >= l.afterMessages) out.askLead = true;
    }
  }
  return out;
}

async function* typeOut(text: string) {
  for (const piece of text.match(/\S+\s*/g) ?? [text]) {
    yield piece;
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** Runs one chat turn and returns a Server-Sent Events stream */
export function chatStream(project: ProjectRow, input: ChatInput): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  const abort = new AbortController();
  return new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          /* client went away */
        }
      };
      const t0 = Date.now();
      const messageId = newId("msg");
      let answer = "";
      const store = (t: string) => (project.settings.privacy.redactPii ? redactText(t) : t);
      try {
        await ensureConversation(project, { ...input, title: store(input.message) });
        const conv = (await one<ConvState>("select status, lead from conversations where id=$1", [input.conversationId])) ?? { status: "bot", lead: null };
        const history = (
          await q<{ role: string; content: string }>(
            "select role, content from messages where conversation_id=$1 and role in ('user','assistant','agent') order by created_at desc limit 8",
            [input.conversationId],
          )
        )
          .reverse()
          .map((m): ChatMsg => ({ role: m.role === "user" ? "user" : "assistant", content: m.content }));
        await q("insert into messages (id, conversation_id, project_id, role, content) values ($1,$2,$3,'user',$4)", [
          newId("msg"),
          input.conversationId,
          project.id,
          store(input.message),
        ]);

        // A person is handling this conversation: store the message for them, don't answer with AI
        if (conv.status === "handoff" || conv.status === "human") {
          await q("update conversations set message_count = message_count + 1, updated_at = now() where id=$1", [input.conversationId]);
          send("meta", { conversationId: input.conversationId, messageId: null, handoff: conv.status });
          send("done", { messageId: null, handoff: conv.status });
          return;
        }
        send("meta", { conversationId: input.conversationId, messageId });

        // 1. Your own written answers come first
        const saved = input.strategy ? null : await matchQa(project, input.message);
        if (saved) {
          const info = { strategy: "qa", label: "Saved answer", reason: `Matched your saved question "${saved.question}" (${Math.round(saved.score * 100)}% similar).`, ms: Date.now() - t0 };
          send("retrieval", info);
          for await (const piece of typeOut(saved.answer)) {
            answer += piece;
            send("delta", { text: piece });
          }
          send("sources", { sources: [] });
          const latency = Date.now() - t0;
          await q(
            "insert into messages (id, conversation_id, project_id, role, content, sources, retrieval, latency_ms, answered, grounding) values ($1,$2,$3,'assistant',$4,'[]',$5,$6,true,1)",
            [messageId, input.conversationId, project.id, answer, JSON.stringify({ ...info, qaId: saved.id, confidence: saved.score }), latency],
          );
          await q("update conversations set message_count = message_count + 2, updated_at = now() where id=$1", [input.conversationId]);
          send("done", { messageId, latencyMs: latency, grounding: 1, ...(await nextSteps(project, input.conversationId, conv, true)) });
          return;
        }

        // 2. Retrieval, routed by the Smart router
        const llm = await getLlm(project.settings.llm);
        const r = await retrieve(project, { projectId: project.id, conversationId: input.conversationId }, input.message, {
          llm,
          history,
          strategy: input.strategy,
        });
        const sources = toPublicSources(r.contexts, r.query);
        send("retrieval", { strategy: r.strategy, label: r.label, reason: r.reason, ms: r.ms });
        // Full context can hold dozens of documents: show only the ones the answer cites, once it's written
        if (r.strategy !== "full-context") send("sources", { sources });

        for await (const piece of generate(llm, project, input.message, r.contexts, history, abort.signal)) {
          answer += piece;
          send("delta", { text: piece });
        }
        const cited = citedIndexes(answer);
        const finalSources = cited.size ? sources.filter((s) => cited.has(s.index)) : r.strategy === "full-context" ? [] : sources.slice(0, 3);
        send("sources", { sources: finalSources });
        const latency = Date.now() - t0;
        const answered = r.contexts.length > 0 && !answer.includes(project.settings.prompt.fallback.slice(0, 40));
        // Score against the passages the answer cites (all passages if it cites none)
        const basis = cited.size ? r.contexts.filter((_, i) => cited.has(i + 1)) : r.contexts;
        const grounding = answered ? groundingScore(answer, basis.length ? basis : r.contexts) : null;
        await q(
          "insert into messages (id, conversation_id, project_id, role, content, sources, retrieval, latency_ms, answered, grounding) values ($1,$2,$3,'assistant',$4,$5,$6,$7,$8,$9)",
          [messageId, input.conversationId, project.id, answer, JSON.stringify(finalSources), JSON.stringify({ strategy: r.strategy, label: r.label, reason: r.reason, query: r.query, confidence: r.confidence, ms: r.ms }), latency, answered, grounding],
        );
        await q("update conversations set message_count = message_count + 2, updated_at = now() where id=$1", [input.conversationId]);
        if (!answered) emit(project, "message.unanswered", { conversationId: input.conversationId, messageId, question: store(input.message) });
        send("done", { messageId, latencyMs: latency, grounding, ...(await nextSteps(project, input.conversationId, conv, answered)) });
      } catch (e) {
        const msg = friendlyError(e as Error);
        send("error", { message: msg });
        if (answer)
          await q("insert into messages (id, conversation_id, project_id, role, content) values ($1,$2,$3,'assistant',$4) on conflict do nothing", [
            messageId,
            input.conversationId,
            project.id,
            answer,
          ]).catch(() => {});
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
    cancel() {
      abort.abort();
    },
  });
}

export function friendlyError(e: Error): string {
  const m = e.message || String(e);
  if (/401|invalid.*api.?key|incorrect api key|unauthorized/i.test(m)) return "The AI model rejected the API key. Check it in Settings → AI model.";
  if (/429|rate.?limit|quota/i.test(m)) return "The AI provider's rate limit was reached. Wait a moment and try again.";
  if (/404|model.*not.*found|does not exist/i.test(m)) return "The AI model name wasn't found at that provider. Check Settings → AI model.";
  if (/ECONNREFUSED|fetch failed|ENOTFOUND|timed? ?out/i.test(m)) return "Couldn't reach the AI model. Check the base URL in Settings, or that Ollama is running.";
  return m.length > 300 ? m.slice(0, 300) + "…" : m;
}
