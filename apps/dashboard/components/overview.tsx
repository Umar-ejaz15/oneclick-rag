"use client";

import Link from "next/link";
import { fmt, timeAgo, useApi } from "@/lib/client";
import { lineOf } from "@/lib/lines";
import { LineBullet } from "./line";
import { Sparkline, TimeChart } from "./charts";
import { cn, PageHeader, pct, Section, Spinner, StatTile } from "./ui";

type Stats = {
  totals: Record<string, number>;
  daily: { day: string; questions: number }[];
  strategies: { strategy: string; n: number }[];
  unanswered: { question: string; created_at: string; conversation_id: string }[];
  steps: { knowledge: boolean; model: boolean; tried: boolean; styled: boolean; installed: boolean };
};

export function Overview({ projectId, name }: { projectId: string; name: string }) {
  const { data } = useApi<Stats>(`/api/projects/${projectId}/stats`, { poll: (d) => d.totals.busy_sources > 0, interval: 3000 });
  const base = `/dashboard/${projectId}`;
  if (!data) return <Spinner />;
  const t = data.totals;
  const helpful = t.up + t.down ? `${t.up + t.down} ratings` : "No ratings yet";
  const steps = [
    { done: data.steps.knowledge, title: "Add knowledge", text: "Your website, files, an API or a database.", href: `${base}/knowledge` },
    { done: data.steps.tried, title: "Ask it something", text: "Check the answers and their sources.", href: `${base}/playground` },
    { done: data.steps.styled, title: "Make it yours", text: "Theme, brand colour and name.", href: `${base}/appearance` },
    { done: data.steps.installed, title: "Put it on your site", text: "One line of code, any website.", href: `${base}/install` },
  ];
  const next = steps.findIndex((s) => !s.done);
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

      {!data.steps.model && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-amber/40 bg-amber-soft px-5 py-3 text-[14px]">
          <span>No AI model is connected, so answers are quoted sentences. Add a key to get written answers.</span>
          <Link href={`${base}/settings#model`} className="font-bold underline underline-offset-2">Connect a model</Link>
        </div>
      )}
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

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Questions" value={fmt(t.questions)} hint={`${fmt(t.conversations)} conversations`}>
          <Sparkline values={data.daily.map((d) => d.questions)} className="text-foreground/70" />
        </StatTile>
        <StatTile label="Answered from content" value={t.answers ? pct(t.answered / t.answers) : "–"} hint={t.answers ? `${fmt(t.answers - t.answered)} not found` : "No answers yet"} />
        <StatTile label="Grounding" value={t.grounding ? pct(t.grounding) : "–"} hint="Answer text backed by sources" />
        <StatTile label="Rated helpful" value={t.up + t.down ? pct(t.up / (t.up + t.down)) : "–"} hint={helpful} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-6">
          <Section title="Questions per day" description="Last 14 days." aside={<Link href={`${base}/insights`} className="text-[13px] font-semibold underline underline-offset-2">All insights</Link>}>
            <TimeChart data={data.daily} series={[{ key: "questions", label: "Questions", color: "var(--foreground)", area: true }]} height={200} />
          </Section>
          <Section title="Lines taken" description="Which retrieval strategy the Smart router chose.">
            {totalStrategies === 0 ? (
              <p className="text-sm text-muted-foreground">Ask a few questions in the playground to see which line each one takes.</p>
            ) : (
              <ul className="space-y-3.5">
                {data.strategies.map((s) => {
                  const l = lineOf(s.strategy);
                  const share = (s.n / totalStrategies) * 100;
                  return (
                    <li key={s.strategy} className="grid grid-cols-[22px_1fr_auto] items-center gap-3">
                      <LineBullet id={s.strategy} />
                      <div>
                        <p className="mb-1 text-[13.5px] font-semibold">{l.name}</p>
                        <svg width="100%" height="8" aria-hidden="true" preserveAspectRatio="none">
                          <line x1="4" y1="4" x2={`${Math.max(share, 2)}%`} y2="4" stroke={l.color === "#1D1D1B" ? "var(--foreground)" : l.color} strokeWidth="7" strokeLinecap="round" strokeDasharray={l.dash || undefined} />
                        </svg>
                      </div>
                      <span className="tabular-nums text-[13px] text-muted-foreground">{s.n}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Needs attention">
            <div className="-mt-2 grid grid-cols-3 divide-x divide-border text-center">
              {[
                { n: t.waiting, label: "Waiting for a person", href: `${base}/conversations` },
                { n: t.leads, label: "Leads", href: `${base}/leads` },
                { n: t.busy_sources, label: "Sources indexing", href: `${base}/knowledge` },
              ].map((x) => (
                <Link key={x.label} href={x.href} className="rounded-[4px] px-2 py-2 hover:bg-muted">
                  <p className={cn("text-[26px] font-extrabold tabular-nums", x.n > 0 && x.label.startsWith("Waiting") && "rounded bg-signal px-1 text-signal-ink")}>{fmt(x.n)}</p>
                  <p className="text-[12px] text-muted-foreground">{x.label}</p>
                </Link>
              ))}
            </div>
          </Section>
          <Section title="Questions to fix" description="Not found in your content, or rated unhelpful.">
            {data.unanswered.length === 0 ? (
              <p className="text-sm text-muted-foreground">None so far.</p>
            ) : (
              <ul className="-my-2 divide-y divide-border">
                {data.unanswered.map((u, i) => (
                  <li key={i}>
                    <Link href={`${base}/conversations?c=${u.conversation_id}`} className="flex items-baseline justify-between gap-4 py-2.5 hover:underline">
                      <span className="line-clamp-1 text-[14px] font-medium">{u.question}</span>
                      <span className="shrink-0 text-[12px] text-muted-foreground">{timeAgo(u.created_at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href={`${base}/insights`} className="mt-4 inline-block text-[13px] font-semibold underline decoration-signal decoration-2 underline-offset-2">See grouped coverage gaps</Link>
          </Section>
        </div>
      </div>
    </>
  );
}
