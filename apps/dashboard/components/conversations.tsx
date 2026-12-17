"use client";

import { Markdown } from "@oneclick-rag/react";
import { MessagesSquare, Search, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, timeAgo, useApi } from "@/lib/client";
import { LineTag } from "./line";
import { Badge, Button, cn, Empty, Input, PageHeader, Spinner } from "./ui";

type Conv = { id: string; title: string | null; origin: string | null; message_count: number; updated_at: string; up: number; down: number; unanswered: number; metadata: Record<string, unknown> };
type Msg = {
  id: string;
  role: string;
  content: string;
  sources: { id: string; index: number; title: string; section: string | null; url: string | null }[];
  retrieval: { label?: string; reason?: string; query?: string } | null;
  rating: number;
  latency_ms: number | null;
  answered: boolean;
  created_at: string;
};

export function Conversations({ projectId }: { projectId: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const { data, loading, refresh } = useApi<{ conversations: Conv[] }>(`/api/projects/${projectId}/conversations${query ? `?q=${encodeURIComponent(query)}` : ""}`);
  const selected = params.get("c") ?? data?.conversations[0]?.id ?? null;
  const { data: detail, loading: loadingDetail } = useApi<{ messages: Msg[] }>(selected ? `/api/projects/${projectId}/conversations/${selected}` : null);
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const select = (id: string) => router.replace(`?c=${id}`, { scroll: false });
  const remove = async () => {
    if (!selected || !confirm("Delete this conversation?")) return;
    await api(`/api/projects/${projectId}/conversations/${selected}`, { method: "DELETE" });
    toast.success("Conversation deleted");
    router.replace("?", { scroll: false });
    refresh();
  };

  const list = data?.conversations ?? [];
  return (
    <>
      <PageHeader title="Conversations" description="What people ask, what the assistant answered, and where each answer came from." />
      {loading ? (
        <Spinner />
      ) : list.length === 0 && !query ? (
        <div className="rounded-[8px] border border-dashed border-border bg-card">
          <Empty icon={<MessagesSquare className="h-6 w-6" />} title="No conversations yet">Chats from your website and the playground appear here.</Empty>
        </div>
      ) : (
        <div className="grid overflow-hidden rounded-[8px] border border-border bg-card lg:h-[calc(100dvh-220px)] lg:grid-cols-[340px_minmax(0,1fr)]">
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
                    className={cn("w-full border-b border-border px-4 py-3 text-left transition", selected === c.id ? "bg-primary-soft" : "hover:bg-muted/60")}
                  >
                    <p className="line-clamp-2 text-[14px] font-medium">{c.title || "Untitled"}</p>
                    <p className="mt-1 flex items-center gap-2 text-[12px] text-muted-foreground">
                      <span>{timeAgo(c.updated_at)}</span>
                      <span>{Math.round(c.message_count / 2)} {c.message_count === 2 ? "question" : "questions"}</span>
                      {c.up > 0 && <span className="inline-flex items-center gap-0.5 text-mint"><ThumbsUp className="h-3 w-3" />{c.up}</span>}
                      {c.down > 0 && <span className="inline-flex items-center gap-0.5 text-danger"><ThumbsDown className="h-3 w-3" />{c.down}</span>}
                    </p>
                  </button>
                </li>
              ))}
              {list.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">No messages match.</li>}
            </ul>
          </div>
          <div className="flex min-h-0 flex-col">
            {selected && (
              <div className="flex items-center justify-between border-b border-border px-5 py-3">
                <p className="truncate text-[13px] text-muted-foreground">
                  {list.find((c) => c.id === selected)?.origin ?? "Playground or API"}
                </p>
                <Button variant="ghost" size="sm" onClick={remove} className="hover:text-danger"><Trash2 className="h-4 w-4" /> Delete</Button>
              </div>
            )}
            <div className="scroll-thin flex-1 space-y-6 overflow-y-auto px-5 py-6">
              {loadingDetail ? (
                <Spinner />
              ) : (
                detail?.messages.map((m) =>
                  m.role === "user" ? (
                    <div key={m.id} className="flex justify-end">
                      <p className="max-w-[80%] whitespace-pre-wrap rounded-[8px] rounded-br-[5px] bg-primary px-4 py-2.5 text-[14px] text-primary-foreground">{m.content}</p>
                    </div>
                  ) : (
                    <div key={m.id} className="max-w-[90%]">
                      <div className="text-[14px] leading-relaxed [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-2 [&_.ocr-cite]:mx-0.5 [&_.ocr-cite]:rounded [&_.ocr-cite]:bg-foreground [&_.ocr-cite]:px-1 [&_.ocr-cite]:text-[10.5px] [&_.ocr-cite]:font-bold [&_.ocr-cite]:text-background">
                        <Markdown text={m.content} maxCite={Math.max(0, ...m.sources.map((s) => s.index))} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                        {m.retrieval?.label && <LineTag id={(m.retrieval as { strategy?: string }).strategy} label={m.retrieval.label} />}
                        {!m.answered && <Badge tone="error">Not found in content</Badge>}
                        {m.rating === 1 && <Badge tone="ready"><ThumbsUp className="h-3 w-3" /> Helpful</Badge>}
                        {m.rating === -1 && <Badge tone="error"><ThumbsDown className="h-3 w-3" /> Not helpful</Badge>}
                        {m.latency_ms && <span>{(m.latency_ms / 1000).toFixed(1)} s</span>}
                      </div>
                      {m.retrieval?.query && m.retrieval.query !== detail.messages[detail.messages.indexOf(m) - 1]?.content && (
                        <p className="mt-1.5 text-[12px] text-muted-foreground">Searched as: “{m.retrieval.query}”</p>
                      )}
                      {m.sources.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {m.sources.map((s) => (
                            <li key={s.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-[12px]">
                              <b className="tabular">{s.index}</b>
                              <span className="truncate">{s.title}{s.section ? ` / ${s.section.split(" > ").pop()}` : ""}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ),
                )
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
