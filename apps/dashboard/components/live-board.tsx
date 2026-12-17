"use client";

import { createClient, Markdown, splitHighlight, type ChatSource, type RetrievalInfo } from "@oneclick-rag/react";
import { useEffect, useMemo, useState } from "react";
import { lineOf } from "@/lib/lines";
import { LineBullet } from "./line";
import { RouteMap } from "./route-map";
import { cn } from "./ui";

type Row = { id: string; question: string; via: "smart" | "tree" | "hybrid" | "full-context"; custom?: boolean };
type Result = { status: "running" | "done" | "error"; retrieval?: RetrievalInfo; sources: ChatSource[]; answer: string; ms?: number; error?: string };

const ROWS: Row[] = [
  { id: "r1", question: "How do I add the chat to my Next.js app?", via: "smart" },
  { id: "r2", question: "What is vectorless tree reasoning?", via: "tree" },
  { id: "r3", question: "Can I use my own theme?", via: "hybrid" },
  { id: "r4", question: "Which databases can it sync with?", via: "full-context" },
];

/** A departure board of real questions, answered live by this site's own guide assistant */
export function LiveBoard({ apiKey }: { apiKey: string }) {
  const [origin, setOrigin] = useState("");
  const [results, setResults] = useState<Record<string, Result>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const [runKey, setRunKey] = useState(0);
  useEffect(() => setOrigin(window.location.origin), []);
  const client = useMemo(() => (origin ? createClient({ apiKey, baseUrl: origin }) : null), [apiKey, origin]);

  async function run(row: Row) {
    if (!client) return;
    setSelected(row.id);
    setRunKey((k) => k + 1);
    const t0 = performance.now();
    const set = (fn: (r: Result) => Result) => setResults((all) => ({ ...all, [row.id]: fn(all[row.id] ?? { status: "running", sources: [], answer: "" }) }));
    setResults((all) => ({ ...all, [row.id]: { status: "running", sources: [], answer: "" } }));
    try {
      await client.streamChat(
        { message: row.question, conversationId: `c_board_${Math.random().toString(36).slice(2, 12)}`, strategy: row.via === "smart" ? undefined : row.via },
        {
          onRetrieval: (info) => set((r) => ({ ...r, retrieval: info })),
          onSources: (sources) => set((r) => ({ ...r, sources })),
          onDelta: (t) => set((r) => ({ ...r, answer: r.answer + t })),
          onDone: () => set((r) => ({ ...r, status: "done", ms: Math.round(performance.now() - t0) })),
          onError: (m) => set((r) => ({ ...r, status: "error", error: m })),
        },
      );
    } catch (e) {
      set((r) => ({ ...r, status: "error", error: (e as Error).message }));
    }
  }

  const rows: Row[] = [...ROWS, { id: "custom", question: custom, via: "smart", custom: true }];
  const sel = selected ? results[selected] : undefined;
  const selRow = rows.find((r) => r.id === selected);
  const cited = sel?.sources[0];

  return (
    <div>
      <div className="overflow-x-auto">
        <RouteMap active={sel?.retrieval?.strategy ?? null} runKey={runKey} className="mx-auto block w-full min-w-[720px] max-w-[1100px]" />
      </div>

      <div className="mt-10 overflow-hidden rounded-[8px] bg-sign text-sign-foreground">
        <div className="grid grid-cols-[1fr_auto] items-center gap-4 border-b border-white/10 px-4 py-3 sm:px-5">
          <p className="text-[15px] font-bold">Departures</p>
          <p className="text-[12.5px] text-sign-foreground/75">Live, from this site&apos;s own guide</p>
        </div>
        <div role="table" aria-label="Questions and the line each one took" className="text-[14.5px]">
          <div role="row" className="hidden grid-cols-[150px_1fr_150px_70px_92px] gap-4 border-b border-white/10 px-5 py-2 text-[12px] font-bold text-signal sm:grid">
            <span role="columnheader">Line</span>
            <span role="columnheader">Question</span>
            <span role="columnheader">Stops</span>
            <span role="columnheader" className="text-right">Time</span>
            <span role="columnheader" className="sr-only">Action</span>
          </div>
          {rows.map((row) => {
            const r = results[row.id];
            const line = r?.retrieval?.strategy ?? (row.via === "smart" ? "smart" : row.via);
            const isSel = selected === row.id;
            return (
              <div
                role="row"
                key={row.id}
                className={cn(
                  "grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 border-b border-white/10 px-4 py-3 last:border-b-0 sm:grid-cols-[150px_1fr_150px_70px_92px] sm:px-5",
                  isSel && "bg-white/[.06]",
                )}
              >
                <span role="cell" className="col-span-2 flex items-center gap-2 font-semibold sm:col-span-1">
                  <LineBullet id={line} size={22} />
                  <span className="text-[13.5px]">{r?.retrieval ? lineOf(line).name : row.via === "smart" ? "Router picks" : lineOf(row.via).name}</span>
                </span>
                <span role="cell" className="col-span-2 sm:col-span-1">
                  {row.custom ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (custom.trim()) run({ ...row, question: custom.trim() });
                      }}
                    >
                      <label htmlFor="board-q" className="sr-only">Your own question</label>
                      <input
                        id="board-q"
                        value={custom}
                        onChange={(e) => setCustom(e.target.value)}
                        placeholder="Ask your own question"
                        className="w-full rounded-[4px] border border-white/20 bg-transparent px-2.5 py-1.5 text-sign-foreground placeholder:text-sign-foreground/70 focus:border-signal focus:outline-none"
                      />
                    </form>
                  ) : (
                    row.question
                  )}
                </span>
                <span role="cell" className="tabular text-[13px] text-sign-foreground/70">
                  {r?.ms ? <span className="sm:hidden">{(r.ms / 1000).toFixed(1)} s, </span> : null}
                  {r?.status === "running" ? "Travelling…" : r?.status === "error" ? "Stopped" : r ? `${r.sources.length} ${r.sources.length === 1 ? "source" : "sources"}` : "–"}
                </span>
                <span role="cell" className="tabular hidden text-right text-[13px] text-sign-foreground/70 sm:block">{r?.ms ? `${(r.ms / 1000).toFixed(1)} s` : "–"}</span>
                <span role="cell" className="text-right">
                  <button
                    type="button"
                    onClick={() => (row.custom ? custom.trim() && run({ ...row, question: custom.trim() }) : run(row))}
                    disabled={!client || r?.status === "running" || (row.custom && !custom.trim())}
                    className="rounded-[4px] bg-signal px-3.5 py-1.5 text-[13px] font-bold text-signal-ink hover:brightness-95 disabled:opacity-40"
                  >
                    {r?.status === "running" ? "Asking" : r ? "Ask again" : "Ask"}
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div aria-live="polite" className="mt-8 min-h-[120px]">
        {sel && selRow && (
          <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-[13px] font-bold text-muted-foreground">Answer to “{selRow.question || custom}”</p>
              {sel.retrieval && <p className="mt-1 text-[13.5px] text-muted-foreground">{sel.retrieval.reason}</p>}
              <div className="prose-doc mt-3 text-[15.5px]">
                {sel.status === "error" ? <p className="text-danger">{sel.error}</p> : <Markdown text={sel.answer || "…"} maxCite={sel.sources.length} />}
              </div>
            </div>
            {cited && (
              <figure className="self-start rounded-[8px] border border-border bg-card p-5">
                <figcaption className="mb-2 text-[13px]">
                  <span className="font-bold">{cited.title}</span>
                  {cited.section && <span className="text-muted-foreground"> › {cited.section.split(" > ").pop()}</span>}
                </figcaption>
                <blockquote className="text-[14.5px] leading-relaxed">
                  {splitHighlight(cited.snippet, sel.answer).map((p, i) =>
                    p.mark ? <mark key={i} className="marker text-inherit">{p.text}</mark> : <span key={i}>{p.text}</span>,
                  )}
                </blockquote>
              </figure>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
