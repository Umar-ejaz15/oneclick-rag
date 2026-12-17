"use client";

import { MessageSquareWarning, PenLine } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { api, fmt, timeAgo, useApi } from "@/lib/client";
import { lineOf } from "@/lib/lines";
import { TimeChart } from "./charts";
import { LineBullet } from "./line";
import { Button, change, Empty, Field, GroundingPill, Meter, Modal, PageHeader, pct, Section, Segmented, Spinner, StatTile, Textarea } from "./ui";

type Cluster = { label: string; count: number; answeredRate: number; grounding: number | null; downvotes: number; examples: string[]; lastAsked: string; conversationId: string };
type Period = Record<string, number>;
type Data = {
  days: number;
  current: Period;
  previous: Period;
  daily: { day: string; questions: number; unanswered: number }[];
  strategies: { strategy: string; n: number; grounding: number | null; latency: number }[];
  topQuestions: Cluster[];
  gaps: Cluster[];
  cited: { title: string; n: number }[];
  neverCited: { title: string; source: string }[];
  savedAnswers: { id: string; question: string; hits: number }[];
};

export function Insights({ projectId }: { projectId: string; publicKey?: string }) {
  const [days, setDays] = useState<"7" | "30" | "90">("30");
  const { data, refresh: reload } = useApi<Data>(`/api/projects/${projectId}/insights?days=${days}`);
  const [fix, setFix] = useState<Cluster | null>(null);
  const base = `/dashboard/${projectId}`;

  const c = data?.current;
  const p = data?.previous;
  const rate = (x?: Period) => (x && x.answers ? x.answered / x.answers : undefined);
  const csat = (x?: Period) => (x && x.up + x.down ? x.up / (x.up + x.down) : undefined);
  const totalStrat = data?.strategies.reduce((n, s) => n + s.n, 0) ?? 0;

  return (
    <>
      <PageHeader
        title="Insights"
        description="What visitors ask, where the assistant falls short, and which content does the work."
        actions={<Segmented value={days} onChange={setDays} options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "90", label: "90 days" }]} />}
      />
      {!data || !c ? (
        <Spinner />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Questions" value={fmt(c.questions)} delta={change(c.questions, p?.questions)} hint={`${fmt(c.conversations)} conversations`} />
            <StatTile label="Answered from content" value={pct(rate(c))} delta={change(rate(c), rate(p))} hint="Everything else is a coverage gap" />
            <StatTile
              label="Grounding"
              value={c.grounding ? pct(c.grounding) : "–"}
              delta={change(c.grounding, p?.grounding)}
              hint="Share of answer text backed by its sources"
            />
            <StatTile label="Rated helpful" value={pct(csat(c))} delta={change(csat(c), csat(p))} hint={c.up + c.down ? `${fmt(c.up + c.down)} ratings` : "No ratings yet"} />
            <StatTile label="Average reply" value={c.latency ? `${(c.latency / 1000).toFixed(1)} s` : "–"} delta={change(c.latency, p?.latency)} goodWhenUp={false} />
            <StatTile label="Asked for a person" value={fmt(c.handoffs)} delta={change(c.handoffs, p?.handoffs)} goodWhenUp={false} hint={c.conversations ? `${pct(1 - c.handoffs / c.conversations)} resolved by the assistant` : undefined} />
            <StatTile label="Leads" value={fmt(c.leads)} delta={change(c.leads, p?.leads)} hint={<Link className="underline underline-offset-2" href={`${base}/leads`}>See all leads</Link>} />
            <StatTile label="Saved answers used" value={fmt(data.savedAnswers.reduce((n, s) => n + s.hits, 0))} hint="Questions answered with your own words" />
          </div>

          <Section title="Questions per day" description="Unanswered questions are the ones worth fixing first.">
            <TimeChart
              data={data.daily}
              series={[
                { key: "questions", label: "Questions", color: "var(--foreground)", area: true },
                { key: "unanswered", label: "Not answered", color: "#C8102E" },
              ]}
            />
          </Section>

          <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
            <Section
              title="Coverage gaps"
              description="Grouped questions the assistant couldn't answer, answered weakly, or got a thumbs down on."
            >
              {data.gaps.length === 0 ? (
                <Empty icon={<MessageSquareWarning className="h-5 w-5" />} title="No gaps found">
                  Every question in this period was answered from your content.
                </Empty>
              ) : (
                <ul className="-my-3 divide-y divide-border">
                  {data.gaps.map((g) => (
                    <li key={g.label} className="flex items-start gap-4 py-3.5">
                      <span className="mt-0.5 grid h-7 min-w-7 place-items-center rounded-full bg-danger-soft px-2 text-[12.5px] font-extrabold tabular-nums text-danger" title={`Asked ${g.count} times`}>
                        {g.count}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{g.label}</p>
                        {g.examples.length > 1 && <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground">Also asked as: {g.examples.filter((e) => e !== g.label).slice(0, 2).join(" · ")}</p>}
                        <p className="mt-1 text-[12px] text-muted-foreground">
                          Last asked {timeAgo(g.lastAsked)}
                          {g.downvotes > 0 && ` · ${g.downvotes} thumbs down`}
                          {" · "}
                          <Link className="underline underline-offset-2 hover:text-foreground" href={`${base}/conversations?c=${g.conversationId}`}>
                            Open conversation
                          </Link>
                        </p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setFix(g)}>
                        <PenLine className="h-3.5 w-3.5" /> Write answer
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title="Lines taken" description="Which retrieval strategy answered, with its grounding and speed.">
              {totalStrat === 0 ? (
                <p className="text-sm text-muted-foreground">No answers in this period.</p>
              ) : (
                <ul className="space-y-4">
                  {data.strategies.map((s) => (
                    <li key={s.strategy}>
                      <div className="mb-1.5 flex items-center gap-2.5 text-[13.5px]">
                        <LineBullet id={s.strategy} size={20} />
                        <span className="flex-1 font-semibold">{lineOf(s.strategy).name}</span>
                        <span className="tabular-nums text-muted-foreground">{pct(s.n / totalStrat)}</span>
                      </div>
                      <div className="ml-[30px] h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full" style={{ width: `${(s.n / totalStrat) * 100}%`, background: lineOf(s.strategy).color === "#1D1D1B" ? "var(--foreground)" : lineOf(s.strategy).color }} />
                      </div>
                      <p className="ml-[30px] mt-1 text-[12px] text-muted-foreground">
                        {fmt(s.n)} answers · {s.grounding !== null ? `${pct(s.grounding)} grounded` : "grounding n/a"} · {(s.latency / 1000).toFixed(1)} s
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>

          <Section title="Top questions" description="Similar questions grouped together, most asked first.">
            {data.topQuestions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing asked in this period yet.</p>
            ) : (
              <div className="-mx-6 -my-6 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[13.5px]">
                  <thead className="border-b border-border text-[12.5px] text-muted-foreground">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Question</th>
                      <th className="px-3 py-3 text-right font-semibold">Asked</th>
                      <th className="w-40 px-3 py-3 font-semibold">Answered</th>
                      <th className="px-6 py-3 text-right font-semibold">Grounding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.topQuestions.map((t) => (
                      <tr key={t.label}>
                        <td className="px-6 py-3">
                          <p className="font-semibold">{t.label}</p>
                          {t.examples.length > 1 && <p className="truncate text-[12px] text-muted-foreground">{t.examples.length} wordings</p>}
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums">{t.count}</td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <Meter value={t.answeredRate} tone={t.answeredRate >= 0.8 ? "good" : t.answeredRate >= 0.5 ? "warn" : "bad"} label="Answered" />
                            <span className="w-10 text-right text-[12.5px] tabular-nums">{pct(t.answeredRate)}</span>
                          </div>
                        </td>
                        <td className="px-6 py-3 text-right">{t.grounding !== null ? <GroundingPill value={t.grounding} /> : <span className="text-muted-foreground">–</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Most cited content" description="The documents answers lean on.">
              {data.cited.length === 0 ? (
                <p className="text-sm text-muted-foreground">No citations yet.</p>
              ) : (
                <ul className="space-y-3">
                  {data.cited.map((d) => (
                    <li key={d.title}>
                      <div className="mb-1 flex justify-between gap-3 text-[13.5px]">
                        <span className="truncate font-semibold">{d.title}</span>
                        <span className="tabular-nums text-muted-foreground">{fmt(d.n)}</span>
                      </div>
                      <Meter value={d.n / data.cited[0].n} />
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <Section title="Never cited" description="Indexed but never used in an answer. Outdated, or a sign of a retrieval problem.">
              {data.neverCited.length === 0 ? (
                <p className="text-sm text-muted-foreground">Every document has been cited at least once.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {data.neverCited.map((d) => (
                    <li key={d.title + d.source} className="flex justify-between gap-3 py-2 text-[13.5px]">
                      <span className="truncate font-medium">{d.title}</span>
                      <span className="shrink-0 text-muted-foreground">{d.source}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </div>
      )}
      <WriteAnswer projectId={projectId} gap={fix} onClose={() => setFix(null)} onSaved={reload} />
    </>
  );
}

/** Closes a coverage gap: the answer is saved and used whenever a similar question comes in */
export function WriteAnswer({ projectId, gap, onClose, onSaved }: { projectId: string; gap: { label: string; examples: string[] } | null; onClose: () => void; onSaved?: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={!!gap} onClose={onClose} title="Write the answer">
      {gap && (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setBusy(true);
            try {
              await api(`/api/projects/${projectId}/qa`, {
                method: "POST",
                json: { question: f.get("question"), answer: f.get("answer"), variants: gap.examples.filter((x) => x !== f.get("question")) },
              });
              toast.success("Saved. Similar questions now get this answer.");
              onSaved?.();
              onClose();
            } catch (x) {
              toast.error((x as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Question" htmlFor="wq">
            <input id="wq" name="question" defaultValue={gap.label} className="h-10 w-full rounded-[6px] border border-border bg-card px-3 text-sm outline-none focus:border-foreground focus:ring-[3px] focus:ring-signal/60" />
          </Field>
          {gap.examples.length > 1 && <p className="text-[12.5px] text-muted-foreground">The other wordings ({gap.examples.length - 1}) are saved too, so they match.</p>}
          <Field label="Answer" htmlFor="wa" hint="Markdown works. Visitors see exactly this text.">
            <Textarea id="wa" name="answer" rows={6} required autoFocus />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" loading={busy}>Save answer</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
