"use client";

import { Markdown, OneClickChat, type ChatMessage, type RetrievalStrategy } from "@oneclick-rag/react";
import { Clock } from "lucide-react";
import { LineBullet, LineTag } from "./line";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/client";
import { Button, cn, Input, PageHeader, Segmented, Select, Switch } from "./ui";

const STRATEGIES: { value: RetrievalStrategy | ""; label: string; blurb: string }[] = [
  { value: "", label: "Project setting", blurb: "Whatever is chosen in Settings" },
  { value: "smart", label: "Smart", blurb: "Picks the best strategy per question" },
  { value: "full-context", label: "Full context", blurb: "Reads every document in full" },
  { value: "tree", label: "Tree reasoning", blurb: "AI navigates each document's table of contents" },
  { value: "hybrid", label: "Hybrid search", blurb: "Vectors and keywords, fused" },
  { value: "vector", label: "Vector search", blurb: "Classic embedding similarity" },
  { value: "keyword", label: "Keyword search", blurb: "Full-text search only" },
];

export function Playground({ projectId, publicKey }: { projectId: string; publicKey: string }) {
  const [mode, setMode] = useState<"chat" | "compare">("chat");
  return (
    <>
      <PageHeader
        title="Playground"
        description="Talk to your assistant exactly as visitors will, or run one question through every retrieval strategy side by side."
        actions={
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: "chat", label: "Chat" },
              { value: "compare", label: "Compare strategies" },
            ]}
          />
        }
      />
      {mode === "chat" ? <ChatMode publicKey={publicKey} /> : <CompareMode projectId={projectId} />}
    </>
  );
}

function ChatMode({ publicKey }: { publicKey: string }) {
  const [origin, setOrigin] = useState("");
  const [strategy, setStrategy] = useState<RetrievalStrategy | "">("");
  const [last, setLast] = useState<ChatMessage | null>(null);
  const [key, setKey] = useState(0);
  useEffect(() => setOrigin(window.location.origin), []);
  if (!origin) return null;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="h-[680px] overflow-hidden rounded-[10px] border border-border bg-card">
        <OneClickChat
          key={`${strategy}-${key}`}
          apiKey={publicKey}
          baseUrl={origin}
          mode="inline"
          persist={false}
          strategy={strategy || undefined}
          themeOverrides={{ shadow: "none", border: "transparent", radius: 0 }}
          onMessage={setLast}
          style={{ height: "100%" }}
        />
      </div>
      <aside className="space-y-6">
        <div>
          <label htmlFor="strat" className="mb-1.5 block text-[13px] font-semibold">Retrieval strategy</label>
          <Select id="strat" value={strategy} onChange={(e) => setStrategy(e.target.value as RetrievalStrategy | "")}>
            {STRATEGIES.map((s) => (
              <option key={s.label} value={s.value}>{s.label}</option>
            ))}
          </Select>
          <p className="mt-1.5 text-[12.5px] text-muted-foreground">{STRATEGIES.find((s) => s.value === strategy)?.blurb}. Changing it starts a new chat.</p>
        </div>
        <div>
          <h3 className="mb-2 text-[13px] font-semibold">Last answer</h3>
          {!last ? (
            <p className="rounded-[8px] bg-muted/60 px-4 py-6 text-center text-[13px] text-muted-foreground">Ask a question to see how the answer was found.</p>
          ) : (
            <div className="space-y-3 rounded-[8px] border border-border bg-card p-4">
              {last.retrieval && (
                <>
                  <LineTag id={last.retrieval.strategy} label={last.retrieval.label} />
                  {last.retrieval.reason && <p className="text-[13px] leading-relaxed text-muted-foreground">{last.retrieval.reason}</p>}
                </>
              )}
              <div>
                <p className="mb-1.5 text-[12px] font-semibold text-muted-foreground">Cited</p>
                {last.sources?.length ? (
                  <ul className="space-y-2">
                    {last.sources.map((s) => (
                      <li key={s.id} className="text-[13px]">
                        <span className="tabular mr-1.5 inline-grid h-5 min-w-5 place-items-center rounded-full bg-foreground px-1 text-[11px] font-bold text-background">{s.index}</span>
                        <span className="font-medium">{s.title}</span>
                        {s.section && <span className="block pl-7 text-[12px] text-muted-foreground">{s.section}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-muted-foreground">No sources cited.</p>
                )}
              </div>
            </div>
          )}
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => { setKey((k) => k + 1); setLast(null); }}>Start over</Button>
        </div>
      </aside>
    </div>
  );
}

type Result = {
  requested: string;
  strategy?: string;
  label?: string;
  reason?: string;
  retrievalMs?: number;
  answerMs?: number;
  contextTokens?: number;
  confidence?: number;
  answer?: string;
  error?: string;
  sources?: { id: string; index: number; title: string; section: string | null; snippet: string }[];
};

const NAMES: Record<string, string> = { smart: "Smart", "full-context": "Full context", tree: "Tree reasoning", hybrid: "Hybrid search", vector: "Vector search", keyword: "Keyword search" };

function CompareMode({ projectId }: { projectId: string }) {
  const [question, setQuestion] = useState("");
  const [generate, setGenerate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<{ results: Result[]; model: string | null } | null>(null);
  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      setData(await api(`/api/projects/${projectId}/compare`, { method: "POST", json: { question, generate } }));
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <form onSubmit={run} className="mb-6 flex flex-col gap-3 rounded-[8px] border border-border bg-card p-4 sm:flex-row sm:items-center">
        <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask one question, for example: What is your refund policy?" required className="h-11 flex-1 text-[15px]" />
        <div className="flex items-center gap-4">
          <div className="w-[210px] shrink-0"><Switch checked={generate} onChange={setGenerate} label="Write answers too" /></div>
          <Button type="submit" variant="primary" size="lg" loading={busy}>Compare</Button>
        </div>
      </form>
      {data && (
        <>
          <p className="mb-4 text-[13px] text-muted-foreground">
            {data.model ? `Answers written by ${data.model}.` : "No AI model connected: tree reasoning is skipped and answers are quotes. Connect one in Settings for the full comparison."}
          </p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.results.map((r) => (
              <article key={r.requested} className={cn("flex flex-col rounded-[8px] border-2 bg-card", r.requested === "smart" ? "border-foreground" : "border-border")}>
                <header className="border-b border-border px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-[17px] font-extrabold"><LineBullet id={r.requested} size={24} />{NAMES[r.requested]}</h3>
                    {r.retrievalMs !== undefined && (
                      <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground"><Clock className="h-3.5 w-3.5" />{((r.retrievalMs + (r.answerMs ?? 0)) / 1000).toFixed(1)} s</span>
                    )}
                  </div>
                  {r.label && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{r.requested === "smart" ? `Chose: ${r.label}` : r.label}{r.contextTokens ? `, ${r.contextTokens.toLocaleString()} tokens read` : ""}</p>}
                </header>
                <div className="flex-1 space-y-3 px-4 py-3 text-[13.5px] leading-relaxed">
                  {r.error ? (
                    <p className="text-danger">{r.error}</p>
                  ) : (
                    <>
                      {r.answer && <div className="[&_li]:ml-4 [&_li]:list-disc [&_p]:mb-2 [&_.ocr-cite]:mx-0.5 [&_.ocr-cite]:rounded [&_.ocr-cite]:bg-foreground [&_.ocr-cite]:px-1 [&_.ocr-cite]:text-[10.5px] [&_.ocr-cite]:font-bold [&_.ocr-cite]:text-background"><Markdown text={r.answer} maxCite={r.sources?.length ?? 0} /></div>}
                      {r.reason && <p className="text-[12.5px] text-muted-foreground">{r.reason}</p>}
                    </>
                  )}
                </div>
                {!!r.sources?.length && (
                  <footer className="border-t border-border px-4 py-3">
                    <p className="mb-1.5 text-[12px] font-semibold text-muted-foreground">Found {r.sources.length}</p>
                    <ul className="space-y-1">
                      {r.sources.slice(0, 5).map((s) => (
                        <li key={s.id} className="truncate text-[12.5px]" title={s.snippet}>
                          <span className="tabular mr-1 font-bold">{s.index}</span>
                          {s.title}
                          {s.section && <span className="text-muted-foreground"> / {s.section.split(" > ").pop()}</span>}
                        </li>
                      ))}
                    </ul>
                  </footer>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
