"use client";

import { Markdown } from "@oneclick-rag/react";
import { Bot, CheckCheck, ChevronDown, Download, Hand, Inbox as InboxIcon, PenLine, Search, Send, ThumbsDown, ThumbsUp, Trash2, UserRound } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, timeAgo, useApi } from "@/lib/client";
import { lineOf } from "@/lib/lines";
import { LineBullet } from "./line";
import { Badge, Button, cn, Empty, GroundingPill, Input, PageHeader, Spinner, Tabs, Textarea } from "./ui";

type Conv = {
  id: string;
  title: string | null;
  origin: string | null;
  status: "bot" | "handoff" | "human" | "resolved";
  lead: { name?: string; email?: string; phone?: string } | null;
  message_count: number;
  updated_at: string;
  created_at: string;
  up: number;
  down: number;
  unanswered: number;
  grounding: number | null;
  last_message: string | null;
};
type Msg = {
  id: string;
  role: "user" | "assistant" | "agent" | "system";
  content: string;
  author: string | null;
  sources: { id: string; index: number; title: string; section: string | null; url: string | null }[];
  retrieval: { strategy?: string; label?: string; reason?: string; query?: string; confidence?: number; ms?: number } | null;
  rating: number;
  latency_ms: number | null;
  answered: boolean;
  grounding: number | null;
  created_at: string;
};
type Detail = { conversation: Conv & { metadata: Record<string, unknown>; handoff_at: string | null }; messages: Msg[] };

const FILTERS = [
  { value: "all", label: "All" },
  { value: "human", label: "Needs a person" },
  { value: "unanswered", label: "Unanswered" },
  { value: "downvoted", label: "Thumbs down" },
  { value: "leads", label: "With lead" },
  { value: "resolved", label: "Resolved" },
] as const;
type Filter = (typeof FILTERS)[number]["value"];

const STATUS: Record<Conv["status"], { label: string; tone: string }> = {
  bot: { label: "Assistant", tone: "neutral" },
  handoff: { label: "Waiting for you", tone: "processing" },
  human: { label: "You're replying", tone: "primary" },
  resolved: { label: "Resolved", tone: "ready" },
};

export function Conversations({ projectId }: { projectId: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const qs = new URLSearchParams({ filter, ...(query ? { q: query } : {}) }).toString();
  const { data, loading, refresh } = useApi<{ conversations: Conv[]; counts: { human?: number; all?: number } }>(`/api/projects/${projectId}/conversations?${qs}`, {
    poll: () => true,
    interval: 10000,
  });
  const list = data?.conversations ?? [];
  const selected = params.get("c") ?? list[0]?.id ?? null;

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const select = (id: string) => router.replace(`?c=${id}`, { scroll: false });

  return (
    <>
      <PageHeader
        title="Inbox"
        description="Every conversation, with the route each answer took. Reply yourself when a visitor asks for a person."
        actions={<ExportMenu projectId={projectId} />}
      />
      <Tabs
        className="mb-4"
        value={filter}
        onChange={(f) => {
          setFilter(f);
          router.replace("?", { scroll: false });
        }}
        tabs={FILTERS.map((f) => ({ ...f, count: f.value === "human" && data?.counts.human ? data.counts.human : undefined }))}
      />
      {loading && !data ? (
        <Spinner />
      ) : (data?.counts.all ?? 0) === 0 ? (
        <div className="rounded-[8px] border border-dashed border-border bg-card">
          <Empty icon={<InboxIcon className="h-6 w-6" />} title="No conversations yet">Chats from your website and the playground appear here.</Empty>
        </div>
      ) : (
        <div className="grid overflow-hidden rounded-[8px] border border-border bg-card lg:h-[calc(100dvh-250px)] lg:min-h-[560px] lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="flex min-h-0 flex-col border-b border-border lg:border-b-0 lg:border-r">
            <div className="border-b border-border p-3">
              <label className="relative block">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search messages" className="pl-9" aria-label="Search messages" />
              </label>
            </div>
            <ul className="scroll-thin max-h-80 flex-1 overflow-y-auto lg:max-h-none">
              {list.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => select(c.id)}
                    aria-current={selected === c.id ? "true" : undefined}
                    className={cn("relative w-full border-b border-border px-4 py-3 text-left transition", selected === c.id ? "bg-primary-soft" : "hover:bg-muted/60")}
                  >
                    {c.status === "handoff" && <span className="absolute left-0 top-0 h-full w-[4px] bg-signal" aria-hidden="true" />}
                    <div className="flex items-start gap-2">
                      <p className="line-clamp-1 flex-1 text-[14px] font-semibold">{c.lead?.name || c.lead?.email || c.title || "Untitled"}</p>
                      <span className="shrink-0 text-[11.5px] text-muted-foreground">{timeAgo(c.updated_at)}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">{c.last_message ?? c.title}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {c.status !== "bot" && <Badge tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Badge>}
                      {c.unanswered > 0 && <Badge tone="error">{c.unanswered} unanswered</Badge>}
                      {c.down > 0 && <span className="inline-flex items-center gap-0.5 text-[12px] text-danger"><ThumbsDown className="h-3 w-3" />{c.down}</span>}
                      {c.up > 0 && <span className="inline-flex items-center gap-0.5 text-[12px] text-mint"><ThumbsUp className="h-3 w-3" />{c.up}</span>}
                      {c.lead && <UserRound className="h-3.5 w-3.5 text-muted-foreground" aria-label="Left contact details" />}
                    </div>
                  </button>
                </li>
              ))}
              {list.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">Nothing here.</li>}
            </ul>
          </div>
          {selected ? <Thread key={selected} projectId={projectId} conversationId={selected} onChange={refresh} /> : <div />}
        </div>
      )}
    </>
  );
}

function ExportMenu({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <Button onClick={() => setOpen(!open)} aria-expanded={open}>
        <Download className="h-4 w-4" /> Export <ChevronDown className="h-3.5 w-3.5" />
      </Button>
      {open && (
        <div className="absolute right-0 top-11 z-20 w-52 overflow-hidden rounded-[6px] border border-border bg-card py-1 shadow-xl" onMouseLeave={() => setOpen(false)}>
          <a className="block px-4 py-2 text-sm hover:bg-muted" href={`/api/projects/${projectId}/conversations/export?format=csv`}>CSV, one row per message</a>
          <a className="block px-4 py-2 text-sm hover:bg-muted" href={`/api/projects/${projectId}/conversations/export?format=json`}>JSON, nested</a>
        </div>
      )}
    </div>
  );
}

function Thread({ projectId, conversationId, onChange }: { projectId: string; conversationId: string; onChange: () => void }) {
  const url = `/api/projects/${projectId}/conversations/${conversationId}`;
  const { data, refresh } = useApi<Detail>(url, { poll: (d) => d.conversation.status === "handoff" || d.conversation.status === "human", interval: 4000 });
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const count = data?.messages.length ?? 0;
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);

  if (!data) return <div className="p-6"><Spinner /></div>;
  const c = data.conversation;
  const act = async (body: Record<string, unknown>, done?: string) => {
    try {
      await api(url, { method: "POST", json: body });
      if (done) toast.success(done);
      await refresh();
      onChange();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const send = async () => {
    if (!reply.trim()) return;
    setSending(true);
    await act({ action: "reply", text: reply });
    setReply("");
    setSending(false);
  };
  const remove = async () => {
    if (!confirm("Delete this conversation? This can't be undone.")) return;
    await api(url, { method: "DELETE" });
    toast.success("Conversation deleted");
    router.replace("?", { scroll: false });
    onChange();
  };

  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-bold">{c.lead?.name || c.lead?.email || "Visitor"}</p>
          <p className="truncate text-[12px] text-muted-foreground">
            {c.lead?.email && c.lead?.name ? `${c.lead.email} · ` : ""}
            {c.origin ?? "Playground or API"} · started {timeAgo(c.created_at)}
          </p>
        </div>
        <Badge tone={STATUS[c.status].tone} pulse={c.status === "handoff"}>{STATUS[c.status].label}</Badge>
        {c.status === "bot" || c.status === "resolved" ? (
          <Button size="sm" onClick={() => act({ action: "status", status: "human" }, "You're handling this conversation")}><Hand className="h-3.5 w-3.5" /> Take over</Button>
        ) : (
          <Button size="sm" onClick={() => act({ action: "status", status: "bot" }, "The assistant is answering again")}><Bot className="h-3.5 w-3.5" /> Hand back</Button>
        )}
        {c.status !== "resolved" && (
          <Button size="sm" onClick={() => act({ action: "status", status: "resolved" }, "Marked resolved")}><CheckCheck className="h-3.5 w-3.5" /> Resolve</Button>
        )}
        <Button variant="ghost" size="icon" onClick={remove} aria-label="Delete conversation" className="hover:text-danger"><Trash2 className="h-4 w-4" /></Button>
      </div>

      <div ref={scroller} className="scroll-thin flex-1 space-y-6 overflow-y-auto px-5 py-6">
        {data.messages.map((m, i) => (
          <MessageView key={m.id} m={m} prev={data.messages[i - 1]} onRevise={(text) => act({ action: "revise", messageId: m.id, text }, "Saved. Similar questions now get this answer.")} />
        ))}
      </div>

      <form
        className="border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <div className="flex items-end gap-2 rounded-[6px] border border-border bg-background p-2 focus-within:border-foreground focus-within:ring-[3px] focus-within:ring-signal/60">
          <label className="sr-only" htmlFor="agent-reply">Reply to the visitor</label>
          <textarea
            id="agent-reply"
            rows={1}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder={c.status === "bot" ? "Reply as yourself. This pauses the assistant for this visitor." : "Reply to the visitor…"}
            className="max-h-36 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none"
          />
          <Button type="submit" variant="primary" size="sm" loading={sending} disabled={!reply.trim()}><Send className="h-3.5 w-3.5" /> Send</Button>
        </div>
      </form>
    </div>
  );
}

function MessageView({ m, prev, onRevise }: { m: Msg; prev?: Msg; onRevise: (text: string) => Promise<void> }) {
  const [trace, setTrace] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  if (m.role === "system") return <p className="mx-auto w-fit rounded-full bg-muted px-3 py-1 text-center text-[12px] text-muted-foreground">{m.content}</p>;
  if (m.role === "user")
    return (
      <div className="flex justify-end">
        <p className="max-w-[80%] whitespace-pre-wrap rounded-[8px] rounded-br-[5px] bg-primary px-4 py-2.5 text-[14px] text-primary-foreground">{m.content}</p>
      </div>
    );
  if (m.role === "agent")
    return (
      <div className="max-w-[85%]">
        <p className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground"><UserRound className="h-3.5 w-3.5" /> {m.author ?? "Team"} · {timeAgo(m.created_at)}</p>
        <p className="whitespace-pre-wrap rounded-[8px] rounded-tl-[5px] border-2 border-signal bg-card px-4 py-2.5 text-[14px]">{m.content}</p>
      </div>
    );
  const line = m.retrieval?.strategy;
  return (
    <div className="max-w-[90%]">
      <div className="text-[14px] leading-relaxed [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-2 [&_.ocr-cite]:mx-0.5 [&_.ocr-cite]:rounded [&_.ocr-cite]:bg-foreground [&_.ocr-cite]:px-1 [&_.ocr-cite]:text-[10.5px] [&_.ocr-cite]:font-bold [&_.ocr-cite]:text-background">
        <Markdown text={m.content} maxCite={Math.max(0, ...m.sources.map((s) => s.index))} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
        {line && (
          <button onClick={() => setTrace(!trace)} aria-expanded={trace} className="inline-flex items-center gap-1.5 rounded-full border border-border py-0.5 pl-0.5 pr-2 font-semibold text-foreground hover:border-foreground/40">
            <LineBullet id={line} size={18} /> {m.retrieval?.label ?? lineOf(line).name}
            <ChevronDown className={cn("h-3 w-3 transition", trace && "rotate-180")} />
          </button>
        )}
        <GroundingPill value={m.grounding} />
        {!m.answered && <Badge tone="error">Not found in content</Badge>}
        {m.rating === 1 && <Badge tone="ready"><ThumbsUp className="h-3 w-3" /> Helpful</Badge>}
        {m.rating === -1 && <Badge tone="error"><ThumbsDown className="h-3 w-3" /> Not helpful</Badge>}
        {m.latency_ms ? <span>{(m.latency_ms / 1000).toFixed(1)} s</span> : null}
        {line !== "qa" && !editing && (
          <button onClick={() => { setDraft(m.answered ? m.content.replace(/\s*\[\d+(?:,\s*\d+)*\]/g, "") : ""); setEditing(true); }} className="inline-flex items-center gap-1 font-semibold text-foreground underline-offset-2 hover:underline">
            <PenLine className="h-3.5 w-3.5" /> Improve this answer
          </button>
        )}
      </div>
      {trace && m.retrieval && (
        <div className="mt-2 rounded-[6px] border border-border bg-background px-3 py-2.5 text-[12.5px]">
          <p><b>Why this line:</b> {m.retrieval.reason}</p>
          {m.retrieval.query && m.retrieval.query !== prev?.content && <p className="mt-1"><b>Searched as:</b> “{m.retrieval.query}”</p>}
          <p className="mt-1 text-muted-foreground">
            Retrieval {m.retrieval.ms ?? "–"} ms{typeof m.retrieval.confidence === "number" ? ` · confidence ${Math.round(m.retrieval.confidence * 100)}%` : ""}
          </p>
        </div>
      )}
      {m.sources.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {m.sources.map((s) => (
            <li key={s.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-[12px]">
              <b className="tabular-nums">{s.index}</b>
              <span className="truncate">{s.title}{s.section ? ` / ${s.section.split(" > ").pop()}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <div className="mt-3 rounded-[6px] border border-foreground/20 bg-background p-3">
          <p className="mb-2 text-[12.5px] text-muted-foreground">
            Write the answer it should have given to “{prev?.content}”. It is saved as a <b className="text-foreground">saved answer</b> and used for this question and similar ones from now on.
          </p>
          <Textarea rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus aria-label="Better answer" />
          <div className="mt-2 flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            <Button size="sm" variant="primary" disabled={!draft.trim()} onClick={async () => { await onRevise(draft); setEditing(false); }}>Save answer</Button>
          </div>
        </div>
      )}
    </div>
  );
}
