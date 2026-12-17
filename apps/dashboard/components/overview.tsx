"use client";

import Link from "next/link";
import { fmt, timeAgo, useApi } from "@/lib/client";
import { lineOf } from "@/lib/lines";
import { LineBullet } from "./line";
import { cn, PageHeader, Spinner } from "./ui";

type Stats = {
  totals: Record<string, number>;
  daily: { day: string; questions: number }[];
  strategies: { strategy: string; n: number }[];
  unanswered: { question: string; created_at: string; conversation_id: string }[];
  steps: { knowledge: boolean; model: boolean; tried: boolean; styled: boolean };
};

export function Overview({ projectId, name }: { projectId: string; name: string }) {
  const { data } = useApi<Stats>(`/api/projects/${projectId}/stats`, { poll: (d) => d.totals.busy_sources > 0, interval: 3000 });
  const base = `/dashboard/${projectId}`;
  if (!data) return <Spinner />;
  const t = data.totals;
  const answerRate = t.answers ? `${Math.round((t.answered / t.answers) * 100)}%` : "No answers yet";
  const helpful = t.up + t.down ? `${Math.round((t.up / (t.up + t.down)) * 100)}% of ${t.up + t.down} ratings` : "No ratings yet";
  const steps = [
    { done: data.steps.knowledge, title: "Add knowledge", text: "Files, your website, an API or a database.", href: `${base}/knowledge` },
    { done: data.steps.model, title: "Connect a model", text: "Gemini and Groq are free. Search works without one.", href: `${base}/settings#model` },
    { done: data.steps.tried, title: "Ask it something", text: "Compare how each line answers.", href: `${base}/playground` },
    { done: data.steps.styled, title: "Make it yours", text: "Theme, colours, starter questions.", href: `${base}/appearance` },
  ];
  const next = steps.findIndex((s) => !s.done);
  const max = Math.max(1, ...data.daily.map((d) => d.questions));
  const totalStrategies = data.strategies.reduce((n, s) => n + s.n, 0);

  return (
    <>
      <PageHeader
        title={name}
        description={t.documents ? `Answers from ${fmt(t.documents)} ${t.documents === 1 ? "document" : "documents"}, about ${fmt(t.tokens)} tokens.` : "No knowledge connected yet."}
        actions={
          <Link href={`${base}/install`} className="inline-flex h-10 items-center rounded-[6px] bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/85">
            Install on your site
          </Link>
        }
      />

      {next >= 0 && (
        <section className="mb-12" aria-labelledby="setup-h">
          <h2 id="setup-h" className="mb-5 text-[16px] font-bold">
            Setup <span className="font-normal text-muted-foreground">{steps.filter((s) => s.done).length} of 4 done</span>
          </h2>
          <ol className="relative grid gap-6 md:grid-cols-4 md:gap-4">
            <span aria-hidden="true" className="absolute left-[11px] top-3 hidden h-[5px] w-[calc(75%+12px)] bg-border md:block" />
            {steps.map((s, i) => (
              <li key={s.title} className="relative flex gap-3 md:block">
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative z-10 grid h-[27px] w-[27px] shrink-0 place-items-center rounded-full border-[4px] bg-background text-[12px] font-extrabold",
                    s.done ? "border-foreground bg-foreground text-background" : i === next ? "border-foreground bg-signal" : "border-border text-muted-foreground",
                  )}
                >
                  {i + 1}
                </span>
                <div className="md:mt-3">
                  <p className={cn("font-bold", s.done && "text-muted-foreground")}>
                    {s.title}
                    {s.done && <span className="sr-only"> (done)</span>}
                  </p>
                  <p className="mt-0.5 text-[13.5px] text-muted-foreground">{s.text}</p>
                  {!s.done && (
                    <Link href={s.href} className={cn("mt-1.5 inline-block text-[13.5px] font-bold underline decoration-2", i === next ? "decoration-signal" : "decoration-border")}>
                      {i === next ? "Do this next" : "Open"}
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
        <section aria-labelledby="status-h">
          <h2 id="status-h" className="mb-3 text-[16px] font-bold">Status</h2>
          <dl className="divide-y divide-border rounded-[8px] border border-border bg-card">
            {[
              ["Conversations", fmt(t.conversations)],
              ["Questions asked", fmt(t.questions)],
              ["Answered from your content", answerRate],
              ["Rated helpful", helpful],
              ["Average reply time", t.latency ? `${(t.latency / 1000).toFixed(1)} s` : "–"],
              ["Sources ready", `${t.ready_sources} of ${t.sources}${t.busy_sources ? `, ${t.busy_sources} indexing` : ""}`],
            ].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-3">
                <dt className="text-[14px] text-muted-foreground">{k}</dt>
                <dd className="tabular text-right text-[15px] font-bold">{v}</dd>
              </div>
            ))}
          </dl>

          <h2 className="mb-3 mt-10 text-[16px] font-bold">Lines taken</h2>
          {totalStrategies === 0 ? (
            <p className="text-sm text-muted-foreground">Ask a few questions in the playground to see which line the Smart router sends each one down.</p>
          ) : (
            <ul className="space-y-3.5">
              {data.strategies.map((s) => {
                const l = lineOf(s.strategy);
                const pct = (s.n / totalStrategies) * 100;
                return (
                  <li key={s.strategy} className="grid grid-cols-[22px_1fr_auto] items-center gap-3">
                    <LineBullet id={s.strategy} />
                    <div>
                      <p className="mb-1 text-[13.5px] font-semibold">{l.name}</p>
                      <svg width="100%" height="8" aria-hidden="true" preserveAspectRatio="none">
                        <line x1="4" y1="4" x2={`${Math.max(pct, 2)}%`} y2="4" stroke={l.color} strokeWidth="7" strokeLinecap="round" strokeDasharray={l.dash || undefined} />
                      </svg>
                    </div>
                    <span className="tabular text-[13px] text-muted-foreground">{s.n}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-4 text-[16px] font-bold">Questions per day, last 14 days</h2>
          <div className="flex h-36 items-end gap-1.5 border-b-2 border-foreground pb-px">
            {data.daily.map((d) => (
              <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end" title={`${d.questions} on ${d.day}`}>
                <div className={cn("w-full rounded-t-[3px]", d.questions ? "bg-foreground group-hover:bg-signal" : "")} style={{ height: d.questions ? `${Math.max(6, (d.questions / max) * 100)}%` : 0 }} />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[12px] text-muted-foreground">
            <span>{new Date(data.daily[0]?.day).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
            <span>Today</span>
          </div>

          <h2 className="mb-1 mt-10 text-[16px] font-bold">Questions to look at</h2>
          <p className="mb-3 text-[13.5px] text-muted-foreground">Not found in your content, or rated unhelpful. Adding content that covers them fixes them.</p>
          {data.unanswered.length === 0 ? (
            <p className="border-y border-border py-5 text-sm text-muted-foreground">None so far.</p>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {data.unanswered.map((u, i) => (
                <li key={i}>
                  <Link href={`${base}/conversations?c=${u.conversation_id}`} className="flex items-baseline justify-between gap-4 py-2.5 hover:bg-card">
                    <span className="line-clamp-1 text-[14px] font-medium">{u.question}</span>
                    <span className="shrink-0 text-[12px] text-muted-foreground">{timeAgo(u.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
