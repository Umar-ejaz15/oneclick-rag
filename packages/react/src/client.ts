import type { ChatMessage, ChatSource, ConversationStatus, LeadInput, RetrievalInfo, WidgetConfig } from "./types";

export type DoneEvent = { messageId: string | null; latencyMs?: number; grounding?: number | null; askLead?: boolean; offerHandoff?: boolean; handoff?: ConversationStatus };

export type StreamHandlers = {
  onMeta?: (meta: { conversationId: string; messageId: string | null; handoff?: ConversationStatus }) => void;
  onRetrieval?: (info: RetrievalInfo) => void;
  onSources?: (sources: ChatSource[]) => void;
  onDelta?: (text: string) => void;
  onDone?: (data: DoneEvent) => void;
  onError?: (message: string) => void;
};

export type OneClickClient = ReturnType<typeof createClient>;

function cleanBase(baseUrl?: string) {
  if (baseUrl) return baseUrl.replace(/\/+$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  return "";
}

/** fetch streams responses in browsers; React Native and some older WebViews only stream through XMLHttpRequest */
export type Transport = "auto" | "fetch" | "xhr";

function isReactNative() {
  return typeof navigator !== "undefined" && (navigator as { product?: string }).product === "ReactNative";
}

function pickTransport(t: Transport): "fetch" | "xhr" {
  if (t !== "auto") return t;
  if (isReactNative()) return "xhr";
  const canStream = typeof ReadableStream !== "undefined" && typeof TextDecoder !== "undefined" && typeof fetch !== "undefined";
  return canStream ? "fetch" : "xhr";
}

/** Small API client. Usable on its own if you want to build something other than a chat UI */
export function createClient({ apiKey, baseUrl, transport = "auto" }: { apiKey: string; baseUrl?: string; transport?: Transport }) {
  const base = cleanBase(baseUrl);
  const mode = pickTransport(transport);
  const headers = { "x-api-key": apiKey };

  async function json<T>(res: Response): Promise<T> {
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((body as { error?: string }).error || `Request failed (${res.status})`);
    return body as T;
  }

  return {
    baseUrl: base,

    getConfig(): Promise<WidgetConfig> {
      return fetch(`${base}/api/v1/config`, { headers }).then((r) => json<WidgetConfig>(r));
    },

    getConversation(id: string): Promise<{ status: ConversationStatus; hasLead: boolean; messages: ChatMessage[] }> {
      return fetch(`${base}/api/v1/conversations/${encodeURIComponent(id)}`, { headers }).then((r) =>
        json<{ status: ConversationStatus; hasLead: boolean; messages: ChatMessage[] }>(r),
      );
    },

    submitLead(lead: LeadInput & { conversationId?: string | null; trigger?: string }) {
      return fetch(`${base}/api/v1/leads`, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify(lead),
      }).then((r) => json<{ ok: true; id: string }>(r));
    },

    handoff(conversationId: string, cancel = false) {
      return fetch(`${base}/api/v1/handoff`, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ conversationId, cancel }),
      }).then((r) => json<{ status: ConversationStatus; message?: string }>(r));
    },

    rate(messageId: string, rating: -1 | 0 | 1) {
      return fetch(`${base}/api/v1/feedback`, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ messageId, rating }),
      }).then((r) => json<{ ok: true }>(r));
    },

    upload(file: File, conversationId: string): Promise<{ name: string; chunks: number }> {
      const form = new FormData();
      form.append("file", file);
      form.append("conversationId", conversationId);
      return fetch(`${base}/api/v1/upload`, { method: "POST", headers, body: form }).then((r) =>
        json<{ name: string; chunks: number }>(r),
      );
    },

    async streamChat(
      body: { message: string; conversationId: string; visitorId?: string; metadata?: Record<string, unknown> },
      handlers: StreamHandlers,
      signal?: AbortSignal,
    ) {
      if (mode === "xhr") return xhrStream(`${base}/api/v1/chat`, { ...headers, "content-type": "application/json", accept: "text/event-stream" }, JSON.stringify(body), handlers, signal);
      const res = await fetch(`${base}/api/v1/chat`, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json", accept: "text/event-stream" },
        body: JSON.stringify(body),
        signal,
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error || `Chat request failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buffer.indexOf("\n\n")) !== -1) {
          const raw = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          dispatch(raw, handlers);
        }
      }
      if (buffer.trim()) dispatch(buffer, handlers);
    },
  };
}

/** Server-sent events over XMLHttpRequest: the response text grows on every progress event */
function xhrStream(url: string, headers: Record<string, string>, body: string, handlers: StreamHandlers, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let seen = 0;
    let buffer = "";
    const drain = (final: boolean) => {
      const text = xhr.responseText || "";
      if (text.length > seen) {
        buffer += text.slice(seen);
        seen = text.length;
      }
      let idx: number;
      while ((idx = buffer.indexOf("\n\n")) !== -1) {
        const raw = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        dispatch(raw, handlers);
      }
      if (final && buffer.trim()) {
        dispatch(buffer, handlers);
        buffer = "";
      }
    };
    xhr.open("POST", url, true);
    xhr.responseType = "text";
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.onprogress = () => {
      if (xhr.status >= 200 && xhr.status < 300) drain(false);
    };
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        let msg = `Chat request failed (${xhr.status})`;
        try {
          msg = (JSON.parse(xhr.responseText) as { error?: string }).error || msg;
        } catch {
          /* not JSON */
        }
        reject(new Error(msg));
        return;
      }
      drain(true);
      resolve();
    };
    xhr.onerror = () => reject(new Error("Network error: couldn't reach the assistant."));
    xhr.onabort = () => {
      const e = new Error("Stopped");
      e.name = "AbortError";
      reject(e);
    };
    if (signal) {
      if (signal.aborted) return xhr.abort();
      signal.addEventListener("abort", () => xhr.abort(), { once: true });
    }
    xhr.send(body);
  });
}

function dispatch(raw: string, h: StreamHandlers) {
  let event = "message";
  const data: string[] = [];
  for (const line of raw.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
  }
  if (!data.length) return;
  let payload: unknown;
  try {
    payload = JSON.parse(data.join("\n"));
  } catch {
    return;
  }
  const p = payload as Record<string, unknown>;
  switch (event) {
    case "meta":
      h.onMeta?.(p as { conversationId: string; messageId: string | null; handoff?: ConversationStatus });
      break;
    case "retrieval":
      h.onRetrieval?.(p as unknown as RetrievalInfo);
      break;
    case "sources":
      h.onSources?.((p.sources as ChatSource[]) ?? []);
      break;
    case "delta":
      h.onDelta?.(String(p.text ?? ""));
      break;
    case "done":
      h.onDone?.(p as DoneEvent);
      break;
    case "error":
      h.onError?.(String(p.message ?? "Something went wrong"));
      break;
  }
}

export function randomId(prefix = "") {
  const c = typeof globalThis !== "undefined" ? (globalThis.crypto as Crypto | undefined) : undefined;
  if (c?.randomUUID) return prefix + c.randomUUID().replace(/-/g, "").slice(0, 24);
  return prefix + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
