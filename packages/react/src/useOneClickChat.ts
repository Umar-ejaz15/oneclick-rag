import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient, randomId } from "./client";
import type { ChatController, ChatMessage, ChatStatus, RetrievalStrategy, WidgetConfig } from "./types";

export type UseOneClickChatOptions = {
  apiKey: string;
  baseUrl?: string;
  /** Keep the conversation after a page reload (default true) */
  persist?: boolean;
  metadata?: Record<string, unknown>;
  strategy?: RetrievalStrategy;
  onMessage?: (message: ChatMessage) => void;
  onError?: (error: string) => void;
};

const storage = {
  get(key: string) {
    try {
      return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* private mode */
    }
  },
  remove(key: string) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

/**
 * Headless chat. Gives you the state and actions, you render whatever UI you like.
 *
 * const chat = useOneClickChat({ apiKey: "pk_...", baseUrl: "http://localhost:3000" })
 * chat.sendMessage("How do refunds work?")
 */
export function useOneClickChat(options: UseOneClickChatOptions): ChatController {
  const { apiKey, baseUrl, persist = true } = options;
  const client = useMemo(() => createClient({ apiKey, baseUrl }), [apiKey, baseUrl]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isUploading, setUploading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const optsRef = useRef(options);
  optsRef.current = options;

  const convKey = `ocr:conv:${apiKey}`;
  const visitorKey = "ocr:visitor";

  const fail = useCallback((msg: string) => {
    setError(msg);
    optsRef.current.onError?.(msg);
  }, []);

  useEffect(() => {
    let alive = true;
    client
      .getConfig()
      .then((c) => alive && setConfig(c))
      .catch((e: Error) => alive && fail(e.message));
    return () => {
      alive = false;
    };
  }, [client, fail]);

  useEffect(() => {
    if (!persist) return;
    const saved = storage.get(convKey);
    if (!saved) return;
    let alive = true;
    client
      .getConversation(saved)
      .then((r) => {
        if (!alive) return;
        setConversationId(saved);
        setMessages(r.messages.map((m) => ({ ...m, status: "done" })));
      })
      .catch(() => storage.remove(convKey));
    return () => {
      alive = false;
    };
  }, [client, convKey, persist]);

  const ensureConversation = useCallback(() => {
    if (conversationId) return conversationId;
    const id = randomId("c_");
    setConversationId(id);
    if (persist) storage.set(convKey, id);
    return id;
  }, [conversationId, convKey, persist]);

  const visitorId = useCallback(() => {
    let v = storage.get(visitorKey);
    if (!v) {
      v = randomId("v_");
      storage.set(visitorKey, v);
    }
    return v;
  }, []);

  const patch = useCallback((id: string, fn: (m: ChatMessage) => ChatMessage) => {
    setMessages((list) => list.map((m) => (m.id === id ? fn(m) : m)));
  }, []);

  const sendMessage = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || status === "searching" || status === "streaming") return;
      setError(null);
      const cid = ensureConversation();
      const userMsg: ChatMessage = { id: randomId("u_"), role: "user", content: message, createdAt: Date.now() };
      let assistantId = randomId("a_");
      const assistant: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        sources: [],
        status: "searching",
        createdAt: Date.now(),
      };
      setMessages((list) => [...list, userMsg, assistant]);
      setStatus("searching");
      const controller = new AbortController();
      abortRef.current = controller;
      let failed = false;
      // Track the reply locally too, so onMessage gets the final message without waiting for React state
      const acc: ChatMessage = { ...assistant };
      try {
        await client.streamChat(
          { message, conversationId: cid, visitorId: visitorId(), metadata: optsRef.current.metadata, strategy: optsRef.current.strategy },
          {
            onMeta: (meta) => {
              const old = assistantId;
              assistantId = meta.messageId;
              acc.id = meta.messageId;
              patch(old, (m) => ({ ...m, id: meta.messageId }));
            },
            onRetrieval: (info) => {
              acc.retrieval = info;
              patch(assistantId, (m) => ({ ...m, retrieval: info }));
            },
            onSources: (sources) => {
              acc.sources = sources;
              patch(assistantId, (m) => ({ ...m, sources }));
            },
            onDelta: (t) => {
              setStatus("streaming");
              acc.content += t;
              patch(assistantId, (m) => ({ ...m, status: "streaming", content: m.content + t }));
            },
            onDone: () => {
              patch(assistantId, (m) => ({ ...m, status: "done" }));
              optsRef.current.onMessage?.({ ...acc, status: "done" });
            },
            onError: (msg) => {
              failed = true;
              patch(assistantId, (m) => ({ ...m, status: "error", content: m.content || msg }));
              fail(msg);
            },
          },
          controller.signal,
        );
        setStatus(failed ? "error" : "idle");
      } catch (e) {
        if ((e as Error).name === "AbortError") {
          patch(assistantId, (m) => ({ ...m, status: "done" }));
          setStatus("idle");
          return;
        }
        const msg = (e as Error).message || "Could not reach the chat server";
        patch(assistantId, (m) => ({ ...m, status: "error", content: m.content || msg }));
        fail(msg);
        setStatus("error");
      } finally {
        abortRef.current = null;
      }
    },
    [client, ensureConversation, fail, patch, status, visitorId],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setConversationId(null);
    setError(null);
    setStatus("idle");
    storage.remove(convKey);
  }, [convKey]);

  const rate = useCallback(
    async (messageId: string, rating: -1 | 0 | 1) => {
      patch(messageId, (m) => ({ ...m, rating }));
      try {
        await client.rate(messageId, rating);
      } catch (e) {
        fail((e as Error).message);
      }
    },
    [client, fail, patch],
  );

  const uploadFile = useCallback(
    async (file: File) => {
      const cid = ensureConversation();
      setUploading(true);
      setError(null);
      const noticeId = randomId("n_");
      setMessages((l) => [...l, { id: noticeId, role: "system", content: `Reading ${file.name}…`, createdAt: Date.now() }]);
      try {
        const r = await client.upload(file, cid);
        patch(noticeId, (m) => ({ ...m, content: `${r.name} is ready. Ask me anything about it.` }));
      } catch (e) {
        patch(noticeId, (m) => ({ ...m, content: `Couldn't read ${file.name}: ${(e as Error).message}` }));
      } finally {
        setUploading(false);
      }
    },
    [client, ensureConversation, patch],
  );

  return { messages, status, error, config, conversationId, sendMessage, stop, reset, rate, uploadFile, isUploading };
}
