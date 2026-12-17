"use client";

import { Check, FlaskConical, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { api, timeAgo, useApi } from "@/lib/client";
import { lineOf } from "@/lib/lines";
import type { Strategy } from "@/lib/types";
import { LineBullet } from "./line";
import { Badge, Button, cn, Empty, Input, Meter, PageHeader, pct, Section, Spinner, Switch } from "./ui";

type Case = { id: string; question: string; expected: string; expectedSource: string };
type CaseResult = { pass: boolean; termHit: number | null; sourceHit: boolean | null; grounding: number | null; ms: number; label: string; strategy: string; answer: string; error?: string };
type Score = { strategy: Strategy; passRate: number; termRate: number | null; sourceRate: number | null; grounding: number | null; ms: number; tokens: number };
type Run = { ranAt: string; model: string | null; generate: boolean; strategies: Score[]; cases: { caseId: string; results: Record<string, CaseResult> }[] };
type EvalSet = { id: string; name: string; cases: Case[]; last_run: Run | null; updated_at: string };

const ALL: Strategy[] = ["smart", "full-context", "tree", "hybrid", "vector", "keyword"];
const newCase = (): Case => ({ id: `case_${Math.random().toString(36).slice(2, 10)}`, question: "", expected: "", expectedSource: "" });

export function Evaluate({ projectId }: { projectId: string; publicKey?: string }) {
  const { data, refresh } = useApi<{ sets: EvalSet[] }>(`/api/projects/${projectId}/evals`);
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState<"empty" | "generate" | null>(null);
  const sets = data?.sets ?? [];
  const current = sets.find((s) => s.id === selected) ?? sets[0] ?? null;

  const create = async (generate: boolean) => {
    setCreating(generate ? "generate" : "empty");
    try {
      const r = await api<{ id: string }>(`/api/projects/${projectId}/evals`, {
        method: "POST",
        json: generate ? { name: "Written from my content", generate: 8 } : { name: `Test set ${sets.length + 1}`, cases: [newCase()] },
      });
      await refresh();
      setSelected(r.id);
      if (generate) toast.success("8 test questions written from your content");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setCreating(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Evaluate"
        description="Measure answers before visitors do. Run a set of test questions through every retrieval line and compare accuracy, grounding and speed."
        actions={
          <>
            <Button onClick={() => create(true)} loading={creating === "generate"}>
              <Sparkles className="h-4 w-4" /> Generate from content
            </Button>
            <Button variant="primary" onClick={() => create(false)} loading={creating === "empty"}>
              <Plus className="h-4 w-4" /> New test set
            </Button>
          </>
        }
      />
      {!data ? (
        <Spinner />
      ) : !current ? (
        <div className="rounded-[8px] border border-border bg-card">
          <Empty icon={<FlaskConical className="h-5 w-5" />} title="No test sets yet">
            Write questions you know the answers to, or let OneClick write them from your knowledge. Then run them through each line.
          </Empty>
        </div>
      ) : (
        <>
          {sets.length > 1 && (
            <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Test sets">
              {sets.map((s) => (
                <button
                  key={s.id}
                  role="tab"
                  aria-selected={s.id === current.id}
                  onClick={() => setSelected(s.id)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition",
                    s.id === current.id ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/30",
                  )}
                >
                  {s.name} <span className="opacity-60">{s.cases.length}</span>
                </button>
              ))}
            </div>
          )}
          <SetEditor key={current.id + current.updated_at} projectId={projectId} set={current} onChange={refresh} />
        </>
      )}
    </>
  );
}

function SetEditor({ projectId, set, onChange }: { projectId: string; set: EvalSet; onChange: () => Promise<unknown> }) {
  const [name, setName] = useState(set.name);
  const [cases, setCases] = useState<Case[]>(set.cases.length ? set.cases : [newCase()]);
  const [strategies, setStrategies] = useState<Strategy[]>(set.last_run?.strategies.map((s) => s.strategy) ?? ["smart", "tree", "hybrid", "vector"]);
  const [generate, setGenerate] = useState(set.last_run?.generate ?? true);
  const [run, setRun] = useState<Run | null>(set.last_run);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState<{ caseId: string; strategy: string } | null>(null);
  const dirty = name !== set.name || JSON.stringify(cases.filter((c) => c.question.trim())) !== JSON.stringify(set.cases);

  useEffect(() => setRun(set.last_run), [set.last_run]);

  const save = async () => {
    setSaving(true);
    try {
      await api(`/api/projects/${projectId}/evals/${set.id}`, { method: "PATCH", json: { name, cases: cases.filter((c) => c.question.trim()) } });
      await onChange();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const start = async () => {
    if (dirty && !(await save())) return;
    setRunning(true);
    try {
      const r = await api<{ run: Run }>(`/api/projects/${projectId}/evals/${set.id}/run`, { method: "POST", json: { strategies, generate } });
      setRun(r.run);
      const best = [...r.run.strategies].sort((a, b) => b.passRate - a.passRate || a.ms - b.ms)[0];
      toast.success(`Done. Best: ${lineOf(best.strategy).name}, ${pct(best.passRate)} passed`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Delete the test set "${set.name}"?`)) return;
    await api(`/api/projects/${projectId}/evals/${set.id}`, { method: "DELETE" });
    await onChange();
  };

  const up = (i: number, patch: Partial<Case>) => setCases(cases.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const ranked = useMemo(() => (run ? [...run.strategies].sort((a, b) => b.passRate - a.passRate || a.ms - b.ms) : []), [run]);
  const runs = cases.filter((c) => c.question.trim()).length * strategies.length;
  const detail = open && run ? run.cases.find((c) => c.caseId === open.caseId)?.results[open.strategy] : null;

  return (
    <div className="space-y-6">
      <Section
        title={
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Test set name"
            className="-ml-1 w-full max-w-md rounded-[4px] bg-transparent px-1 text-[16px] font-bold outline-none focus:ring-[3px] focus:ring-signal/60"
          />
        }
        description="A question passes when the answer contains every expected term and the expected document was retrieved. Leave either empty to skip that check."
        aside={
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={remove} aria-label="Delete test set"><Trash2 className="h-4 w-4" /></Button>
            <Button size="sm" onClick={save} loading={saving} disabled={!dirty}>Save</Button>
          </div>
        }
      >
        <div className="-mx-6 -mt-6 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13.5px]">
            <thead className="border-b border-border text-[12.5px] text-muted-foreground">
              <tr>
                <th className="w-10 px-6 py-3 font-semibold">#</th>
                <th className="px-2 py-3 font-semibold">Question</th>
                <th className="w-[26%] px-2 py-3 font-semibold">Answer must mention</th>
                <th className="w-[20%] px-2 py-3 font-semibold">Should cite</th>
                <th className="w-12 px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {cases.map((c, i) => (
                <tr key={c.id}>
                  <td className="px-6 py-2 tabular-nums text-muted-foreground">{i + 1}</td>
                  <td className="px-2 py-2"><Input value={c.question} onChange={(e) => up(i, { question: e.target.value })} placeholder="How long do refunds take?" aria-label={`Question ${i + 1}`} /></td>
                  <td className="px-2 py-2"><Input value={c.expected} onChange={(e) => up(i, { expected: e.target.value })} placeholder="14 days, invoice" aria-label={`Expected terms ${i + 1}`} /></td>
                  <td className="px-2 py-2"><Input value={c.expectedSource} onChange={(e) => up(i, { expectedSource: e.target.value })} placeholder="Billing" aria-label={`Expected document ${i + 1}`} /></td>
                  <td className="px-6 py-2">
                    <Button size="icon" variant="ghost" onClick={() => setCases(cases.filter((_, j) => j !== i))} aria-label={`Remove question ${i + 1}`}><X className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Button size="sm" variant="outline" className="mt-4" onClick={() => setCases([...cases, newCase()])}><Plus className="h-3.5 w-3.5" /> Add question</Button>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-5 border-t border-border pt-5">
          <fieldset>
            <legend className="mb-2 text-[13px] font-semibold">Lines to test</legend>
            <div className="flex flex-wrap gap-2">
              {ALL.map((s) => {
                const on = strategies.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setStrategies(on ? strategies.filter((x) => x !== s) : [...strategies, s])}
                    className={cn("inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-[13px] font-semibold transition", on ? "border-foreground bg-card" : "border-border text-muted-foreground opacity-70 hover:opacity-100")}
                  >
                    <LineBullet id={s} size={20} />
                    {lineOf(s).name}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-5">
            <div className="w-56"><Switch checked={generate} onChange={setGenerate} label="Write answers" description="Off: check retrieval only. Faster, no model cost." /></div>
            <Button variant="signal" size="lg" onClick={start} loading={running} disabled={!runs || runs > 120}>
              {running ? "Running…" : `Run ${runs} ${runs === 1 ? "test" : "tests"}`}
            </Button>
          </div>
        </div>
      </Section>

      {run && (
        <Section title="Results" description={`Ran ${timeAgo(run.ranAt)}${run.model ? ` with ${run.model}` : " without an AI model (quoted answers)"}.`}>
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
            {ranked.map((s, i) => (
              <div key={s.strategy} className={cn("rounded-[8px] border p-4", i === 0 ? "border-foreground" : "border-border")}>
                <div className="flex items-center gap-2.5">
                  <LineBullet id={s.strategy} size={24} />
                  <p className="flex-1 font-bold">{lineOf(s.strategy).name}</p>
                  {i === 0 && <Badge tone="primary">Best</Badge>}
                </div>
                <p className="mt-3 text-[30px] font-extrabold leading-none tabular-nums">{pct(s.passRate)}</p>
                <p className="mb-2 text-[12.5px] text-muted-foreground">passed</p>
                <Meter value={s.passRate} tone={s.passRate >= 0.8 ? "good" : s.passRate >= 0.5 ? "warn" : "bad"} label="Pass rate" />
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[12.5px]">
                  <dt className="text-muted-foreground">Expected terms</dt><dd className="text-right tabular-nums">{pct(s.termRate)}</dd>
                  <dt className="text-muted-foreground">Right document</dt><dd className="text-right tabular-nums">{pct(s.sourceRate)}</dd>
                  <dt className="text-muted-foreground">Grounding</dt><dd className="text-right tabular-nums">{pct(s.grounding)}</dd>
                  <dt className="text-muted-foreground">Avg time</dt><dd className="text-right tabular-nums">{(s.ms / 1000).toFixed(2)} s</dd>
                  <dt className="text-muted-foreground">Context read</dt><dd className="text-right tabular-nums">{s.tokens.toLocaleString()} tokens</dd>
                </dl>
              </div>
            ))}
          </div>

          <h3 className="mb-2 mt-8 text-[14px] font-bold">Per question</h3>
          <div className="-mx-6 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="border-y border-border text-[12px] text-muted-foreground">
                <tr>
                  <th className="px-6 py-2.5 font-semibold">Question</th>
                  {run.strategies.map((s) => (
                    <th key={s.strategy} className="px-2 py-2.5 text-center font-semibold" title={lineOf(s.strategy).name}>
                      <span className="inline-flex"><LineBullet id={s.strategy} size={20} /></span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {run.cases.map((rc) => {
                  const c = set.cases.find((x) => x.id === rc.caseId);
                  return (
                    <tr key={rc.caseId}>
                      <td className="max-w-[380px] px-6 py-2.5"><span className="line-clamp-2">{c?.question ?? "Removed question"}</span></td>
                      {run.strategies.map((s) => {
                        const r = rc.results[s.strategy];
                        return (
                          <td key={s.strategy} className="px-2 py-2.5 text-center">
                            {r && (
                              <button
                                type="button"
                                onClick={() => setOpen({ caseId: rc.caseId, strategy: s.strategy })}
                                className={cn("inline-grid h-7 w-7 place-items-center rounded-full transition hover:ring-2 hover:ring-foreground/30", r.pass ? "bg-mint-soft text-mint" : "bg-danger-soft text-danger")}
                                aria-label={`${lineOf(s.strategy).name}: ${r.pass ? "passed" : "failed"}. Show details`}
                              >
                                {r.pass ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {detail && open && (
            <div className="mt-5 rounded-[8px] border border-border bg-background p-4 text-[13.5px]">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <LineBullet id={open.strategy} size={20} />
                <b>{lineOf(open.strategy).name}</b>
                <span className="text-muted-foreground">· {detail.label} · {detail.ms} ms</span>
                {detail.termHit !== null && <Badge tone={detail.termHit >= 0.999 ? "ready" : "error"}>Terms {pct(detail.termHit)}</Badge>}
                {detail.sourceHit !== null && <Badge tone={detail.sourceHit ? "ready" : "error"}>{detail.sourceHit ? "Right document" : "Wrong document"}</Badge>}
                <button className="ml-auto text-muted-foreground hover:text-foreground" onClick={() => setOpen(null)} aria-label="Close details"><X className="h-4 w-4" /></button>
              </div>
              <p className="whitespace-pre-wrap text-muted-foreground">{detail.error ?? (detail.answer || "Retrieval only, no answer written.")}</p>
            </div>
          )}
        </Section>
      )}
    </div>
  );
}
