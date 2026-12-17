import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient, randomId } from "./client";
import type { ChatController, ChatMessage, ChatStatus, ConversationStatus, LeadInput, RetrievalStrategy, WidgetConfig } from "./types";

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
  const [conversationStatus, setConvStatus] = useState<ConversationStatus>("bot");
  const [leadDone, setLeadDone] = useState(false);
  const [leadAsked, setLeadAsked] = useState(false);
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
        setConvStatus(r.status ?? "bot");
        if (r.hasLead) setLeadDone(true);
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
              if (!meta.messageId) {
                // A person is handling the conversation: no AI reply
                setMessages((list) => list.filter((m) => m.id !== assistantId));
                if (meta.handoff) setConvStatus(meta.handoff);
                return;
              }
              const old = assistantId;
              const next = meta.messageId;
              assistantId = next;
              acc.id = next;
              patch(old, (m) => ({ ...m, id: next }));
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
            onDone: (d) => {
              if (!d.messageId) return;
              acc.grounding = d.grounding ?? null;
              acc.offerHandoff = !!d.offerHandoff;
              patch(assistantId, (m) => ({ ...m, status: "done", grounding: d.grounding ?? null, offerHandoff: !!d.offerHandoff }));
              if (d.askLead) setLeadAsked(true);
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
    setConvStatus("bot");
    setLeadAsked(false);
    storage.remove(convKey);
  }, [convKey]);

  // While a person is involved, check for their replies every few seconds
  useEffect(() => {
    if (!conversationId || (conversationStatus !== "handoff" && conversationStatus !== "human")) return;
    let alive = true;
    const tick = async () => {
      try {
        const r = await client.getConversation(conversationId);
        if (!alive) return;
        setConvStatus(r.status);
        setMessages((list) => {
          const have = new Set(list.map((m) => m.id));
          const fresh = r.messages.filter((m) => (m.role === "agent" || m.role === "system") && !have.has(m.id)).map((m) => ({ ...m, status: "done" as const }));
          return fresh.length ? [...list, ...fresh] : list;
        });
      } catch {
        /* try again next tick */
      }
    };
    const t = setInterval(tick, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [client, conversationId, conversationStatus]);

  const requestHandoff = useCallback(async () => {
    const cid = ensureConversation();
    try {
      const r = await client.handoff(cid);
      setConvStatus(r.status);
      // Show the server's own notice (same id the poll will see, so it isn't added twice)
      const conv = await client.getConversation(cid).catch(() => null);
      if (conv)
        setMessages((list) => {
          const have = new Set(list.map((m) => m.id));
          const fresh = conv.messages.filter((m) => (m.role === "agent" || m.role === "system") && !have.has(m.id)).map((m) => ({ ...m, status: "done" as const }));
          return [...list, ...fresh];
        });
    } catch (e) {
      fail((e as Error).message);
    }
  }, [client, ensureConversation, fail]);

  const cancelHandoff = useCallback(async () => {
    if (!conversationId) return;
    try {
      const r = await client.handoff(conversationId, true);
      setConvStatus(r.status);
    } catch (e) {
      fail((e as Error).message);
    }
  }, [client, conversationId, fail]);

  const submitLead = useCallback(
    async (lead: LeadInput) => {
      const cid = ensureConversation();
      await client.submitLead({ ...lead, conversationId: cid, trigger: config?.leads?.mode });
      setLeadDone(true);
      setMessages((l) => [...l, { id: randomId("n_"), role: "system", content: "Thanks, your details were sent.", createdAt: Date.now(), status: "done" }]);
    },
    [client, config, ensureConversation],
  );

  const dismissLead = useCallback(() => {
    setLeadDone(true);
    setLeadAsked(false);
  }, []);

  const leadMode = config?.leads?.mode;
  const leadFormOpen = !!leadMode && !leadDone && (leadMode === "before" ? messages.length === 0 : leadAsked);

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

  return {
    messages,
    status,
    error,
    config,
    conversationId,
    sendMessage,
    stop,
    reset,
    rate,
    uploadFile,
    isUploading,
    conversationStatus,
    requestHandoff,
    cancelHandoff,
    leadFormOpen,
    submitLead,
    dismissLead,
  };
}
