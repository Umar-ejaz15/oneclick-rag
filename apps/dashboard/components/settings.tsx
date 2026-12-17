"use client";

import { ExternalLink } from "lucide-react";
import { LineBullet, LineSample } from "./line";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { PROVIDERS } from "@/lib/providers";
import type { LlmProvider, ProjectSettings, Strategy } from "@/lib/types";
import { Button, cn, Field, Input, PageHeader, Section, Select, Spinner, Switch, Textarea } from "./ui";

const STRATEGIES: { value: Strategy; title: string; text: string }[] = [
  { value: "smart", title: "Smart (recommended)", text: "Reads everything when it fits, navigates the table of contents when it doesn't, and falls back to search when unsure." },
  { value: "full-context", title: "Full context", text: "Always gives the model all content. Most complete, but slow and costly for large knowledge." },
  { value: "tree", title: "Tree reasoning", text: "Vectorless. The AI reads each document's outline and picks sections, like a person using a contents page." },
  { value: "hybrid", title: "Hybrid search", text: "Vector similarity and keyword search, fused. Fast and good for large or row-shaped data.",  },
  { value: "vector", title: "Vector search", text: "Classic RAG. Kept mainly for comparison.",  },
  { value: "keyword", title: "Keyword search", text: "Exact words only. Useful for codes, SKUs and names." },
];

type ProjectResp = { project: { name: string; settings: ProjectSettings } };

export function Settings({ projectId }: { projectId: string }) {
  const { data } = useApi<ProjectResp>(`/api/projects/${projectId}`);
  const router = useRouter();
  const [name, setName] = useState("");
  const [s, setS] = useState<ProjectSettings | null>(null);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [domains, setDomains] = useState("");

  useEffect(() => {
    if (data && !s) {
      setS(data.project.settings);
      setName(data.project.name);
      setDomains(data.project.settings.security.allowedDomains.join("\n"));
      setSaved(JSON.stringify([data.project.name, data.project.settings]));
    }
  }, [data, s]);

  if (!s) return <Spinner />;
  const current: ProjectSettings = { ...s, security: { ...s.security, allowedDomains: domains.split(/[\s,]+/).map((d) => d.trim()).filter(Boolean) } };
  const dirty = JSON.stringify([name, current]) !== saved;
  const up = <K extends keyof ProjectSettings>(k: K, patch: Partial<ProjectSettings[K]>) => setS({ ...s, [k]: { ...s[k], ...patch } });
  const preset = s.llm.provider !== "default" && s.llm.provider !== "none" && s.llm.provider !== "custom" ? PROVIDERS[s.llm.provider] : null;

  const save = async () => {
    setBusy(true);
    try {
      const r = await api<ProjectResp & { reindexing: boolean }>(`/api/projects/${projectId}`, { method: "PATCH", json: { name, settings: current } });
      setS(r.project.settings);
      setSaved(JSON.stringify([r.project.name, r.project.settings]));
      toast.success(r.reindexing ? "Saved. All sources are being re-indexed with the new embeddings." : "Settings saved");
      router.refresh();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    if (dirty && !(await save())) return;
    setTesting(true);
    try {
      const r = await api<{ ok: boolean; message: string }>(`/api/projects/${projectId}/test-model`, { method: "POST" });
      (r.ok ? toast.success : toast.error)(r.message);
    } finally {
      setTesting(false);
    }
  };

  const del = async () => {
    if (prompt(`Type the project name to delete it and all its knowledge and conversations:\n${name}`) !== name) return;
    await api(`/api/projects/${projectId}`, { method: "DELETE" });
    toast.success("Project deleted");
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <>
      <PageHeader
        title="Settings"
        description="How the assistant thinks: the AI model, how it finds answers, and who may use it."
        actions={<Button variant="primary" onClick={save} loading={busy} disabled={!dirty}>Save changes</Button>}
      />
      <div className="space-y-6">
        <Section title="General">
          <Field label="Project name" htmlFor="pn" className="max-w-md"><Input id="pn" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        </Section>

        <div id="model" className="scroll-mt-8">
          <Section title="AI model" description="Writes the answers and powers tree reasoning. Any OpenAI-compatible API works.">
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Provider" htmlFor="prov">
                <Select id="prov" value={s.llm.provider} onChange={(e) => up("llm", { provider: e.target.value as LlmProvider, baseUrl: "", model: "" })}>
                  <option value="default">Use the server default (.env file)</option>
                  {Object.entries(PROVIDERS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
                  <option value="custom">Other OpenAI-compatible API</option>
                  <option value="none">No AI model (quotes only)</option>
                </Select>
              </Field>
              {preset && (
                <div className="flex items-end pb-2">
                  <a href={preset.keyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline">
                    {s.llm.provider === "ollama" ? "Download Ollama" : "Get an API key"} <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
              {s.llm.provider !== "default" && s.llm.provider !== "none" && (
                <>
                  {s.llm.provider !== "ollama" && (
                    <Field label="API key" htmlFor="key" hint="Stored on your server. Never sent to visitors.">
                      <Input id="key" type="password" autoComplete="off" value={s.llm.apiKey} onChange={(e) => up("llm", { apiKey: e.target.value })} placeholder="Paste your key" />
                    </Field>
                  )}
                  <Field label="Model" htmlFor="model-name" hint={preset ? `Default: ${preset.model}` : undefined}>
                    <Input id="model-name" value={s.llm.model} onChange={(e) => up("llm", { model: e.target.value })} placeholder={preset?.model ?? "model-name"} />
                  </Field>
                  <Field label="Base URL" htmlFor="burl" hint={preset ? "Leave empty to use the provider's address." : undefined} className={s.llm.provider === "ollama" ? "" : "md:col-span-2"}>
                    <Input id="burl" value={s.llm.baseUrl} onChange={(e) => up("llm", { baseUrl: e.target.value })} placeholder={preset?.baseUrl ?? "https://…/v1"} className="font-mono text-[13px]" />
                  </Field>
                </>
              )}
              <Field label={`Creativity: ${s.llm.temperature}`} htmlFor="temp" hint="Keep it low for factual answers.">
                <input id="temp" type="range" min={0} max={1} step={0.1} value={s.llm.temperature} onChange={(e) => up("llm", { temperature: Number(e.target.value) })} className="w-full" />
              </Field>
            </div>
            <div className="mt-5">
              <Button variant="outline" onClick={test} loading={testing}>Test connection</Button>
            </div>
          </Section>
        </div>

        <Section title="How answers are found" description="The retrieval strategy. Try them side by side in Playground, Compare strategies.">
          <div className="grid gap-3 md:grid-cols-2">
            {STRATEGIES.map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => up("retrieval", { strategy: st.value })}
                aria-pressed={s.retrieval.strategy === st.value}
                className={cn(
                  "flex gap-3 rounded-[8px] border-2 p-4 text-left transition",
                  s.retrieval.strategy === st.value ? "border-foreground bg-primary-soft" : "border-border hover:border-foreground/40",
                )}
              >
                <LineBullet id={st.value} size={26} />
                <span>
                  <span className="flex items-center gap-2 text-sm font-bold">{st.title}<LineSample id={st.value} width={34} /></span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{st.text}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <Field label="Passages per answer" htmlFor="topk" hint="For search strategies.">
              <Input id="topk" type="number" min={1} max={20} value={s.retrieval.topK} onChange={(e) => up("retrieval", { topK: Number(e.target.value) })} />
            </Field>
            <Field label="Full context limit (tokens)" htmlFor="budget" hint="Smart reads everything in full below this size. Raise it for long-context models like Gemini.">
              <Input id="budget" type="number" min={0} step={1000} value={s.retrieval.fullContextBudget} onChange={(e) => up("retrieval", { fullContextBudget: Number(e.target.value) })} />
            </Field>
          </div>
          <div className="mt-4 divide-y divide-border">
            <div className="py-2"><Switch checked={s.retrieval.queryRewrite} onChange={(v) => up("retrieval", { queryRewrite: v })} label="Rewrite follow-up questions" description={`Turns "and for kids?" into "What is the refund policy for kids' shoes?" before searching.`} /></div>
            <div className="py-2"><Switch checked={s.retrieval.aiSummaries} onChange={(v) => up("retrieval", { aiSummaries: v })} label="AI section summaries" description="While indexing, the AI writes a one-line summary of every section. Improves tree reasoning; makes indexing slower and uses tokens." /></div>
          </div>
        </Section>

        <Section title="Search model (embeddings)" description="Turns text into vectors for hybrid and vector search. Changing it re-indexes everything.">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Embeddings" htmlFor="emb">
              <Select id="emb" value={s.embeddings.provider} onChange={(e) => up("embeddings", { provider: e.target.value as ProjectSettings["embeddings"]["provider"] })}>
                <option value="local">Local model, free and private (all-MiniLM-L6-v2)</option>
                <option value="lite">Lite, no download (keyword-style)</option>
                <option value="openai-compatible">Embedding API (OpenAI, Gemini, Ollama…)</option>
              </Select>
            </Field>
            {s.embeddings.provider === "openai-compatible" && (
              <>
                <Field label="Model" htmlFor="emodel"><Input id="emodel" value={s.embeddings.model} onChange={(e) => up("embeddings", { model: e.target.value })} placeholder="text-embedding-3-small" /></Field>
                <Field label="Base URL" htmlFor="eurl"><Input id="eurl" value={s.embeddings.baseUrl} onChange={(e) => up("embeddings", { baseUrl: e.target.value })} placeholder="https://api.openai.com/v1" className="font-mono text-[13px]" /></Field>
                <Field label="API key" htmlFor="ekey"><Input id="ekey" type="password" value={s.embeddings.apiKey} onChange={(e) => up("embeddings", { apiKey: e.target.value })} /></Field>
              </>
            )}
          </div>
        </Section>

        <Section title="Answer style">
          <div className="space-y-5">
            <Field label="Instructions" htmlFor="instr" hint="Personality, tone and anything it should always or never do.">
              <Textarea id="instr" rows={4} value={s.prompt.instructions} onChange={(e) => up("prompt", { instructions: e.target.value })} />
            </Field>
            <Switch checked={s.prompt.strict} onChange={(v) => up("prompt", { strict: v })} label="Only answer from my content" description="When off, the assistant may add general knowledge and says when it does." />
            <Field label="When it can't find the answer" htmlFor="fb">
              <Input id="fb" value={s.prompt.fallback} onChange={(e) => up("prompt", { fallback: e.target.value })} />
            </Field>
          </div>
        </Section>

        <div id="leads" className="scroll-mt-8">
          <Section title="Lead capture" description="Ask visitors for their contact details inside the chat. They appear on the Leads page.">
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="When to ask" htmlFor="lmode">
                <Select id="lmode" value={s.leads.mode} onChange={(e) => up("leads", { mode: e.target.value as ProjectSettings["leads"]["mode"] })}>
                  <option value="off">Never</option>
                  <option value="fallback">Only when the assistant can't answer</option>
                  <option value="after">After a few answers</option>
                  <option value="before">Before the first question</option>
                </Select>
              </Field>
              {s.leads.mode === "after" && (
                <Field label="Answers before asking" htmlFor="lafter">
                  <Input id="lafter" type="number" min={1} max={20} value={s.leads.afterMessages} onChange={(e) => up("leads", { afterMessages: Number(e.target.value) })} />
                </Field>
              )}
              {s.leads.mode !== "off" && (
                <>
                  <Field label="Form title" htmlFor="ltitle"><Input id="ltitle" value={s.leads.title} onChange={(e) => up("leads", { title: e.target.value })} /></Field>
                  <Field label="Form text" htmlFor="ldesc"><Input id="ldesc" value={s.leads.description} onChange={(e) => up("leads", { description: e.target.value })} /></Field>
                  <Switch checked={s.leads.askName} onChange={(v) => up("leads", { askName: v })} label="Ask for a name" />
                  <Switch checked={s.leads.askPhone} onChange={(v) => up("leads", { askPhone: v })} label="Ask for a phone number (optional for visitors)" />
                </>
              )}
            </div>
          </Section>
        </div>

        <Section title="Talk to a person" description="Visitors can ask for a human. You get the conversation in the Inbox and reply from there; the assistant stays quiet until you hand it back.">
          <div className="space-y-4">
            <Switch checked={s.handoff.enabled} onChange={(v) => up("handoff", { enabled: v })} label="Let visitors ask for a person" description="Adds a person button to the chat header." />
            {s.handoff.enabled && (
              <div className="grid gap-5 md:grid-cols-2">
                <Field label="Button label" htmlFor="hlabel"><Input id="hlabel" value={s.handoff.label} onChange={(e) => up("handoff", { label: e.target.value })} /></Field>
                <Field label="Message shown after asking" htmlFor="hmsg"><Input id="hmsg" value={s.handoff.message} onChange={(e) => up("handoff", { message: e.target.value })} /></Field>
                <div className="md:col-span-2">
                  <Switch checked={s.handoff.offerOnFallback} onChange={(v) => up("handoff", { offerOnFallback: v })} label="Offer it when an answer isn't found" description="Shows the button under the reply instead of leaving the visitor stuck." />
                </div>
              </div>
            )}
            <p className="text-[12.5px] text-muted-foreground">Want an alert? Add a webhook for <code className="font-mono">handoff.requested</code> on the Integrations page (Slack, email via Zapier, and so on).</p>
          </div>
        </Section>

        <Section title="Saved answers" description="Your own written answers, matched before any search. Manage them in Knowledge, Saved answers.">
          <div className="grid gap-5 md:grid-cols-2">
            <Switch checked={s.qa.enabled} onChange={(v) => up("qa", { enabled: v })} label="Use saved answers" />
            <Field label={`Match strictness: ${Math.round(s.qa.threshold * 100)}%`} htmlFor="qat" hint="Higher means a question must be worded more closely to use the saved answer.">
              <input id="qat" type="range" min={0.5} max={0.95} step={0.05} value={s.qa.threshold} onChange={(e) => up("qa", { threshold: Number(e.target.value) })} className="w-full" />
            </Field>
          </div>
        </Section>

        <Section title="Privacy" description="Control what personal data is kept.">
          <div className="grid gap-5 md:grid-cols-2">
            <Switch
              checked={s.privacy.redactPii}
              onChange={(v) => up("privacy", { redactPii: v })}
              label="Remove personal details"
              description="Emails, phone numbers, card numbers and ID numbers are replaced with [email], [phone] and so on, in stored chats and in newly indexed content."
            />
            <Field label="Delete conversations after (days)" htmlFor="ret" hint="0 keeps them forever. Runs daily.">
              <Input id="ret" type="number" min={0} value={s.privacy.retentionDays} onChange={(e) => up("privacy", { retentionDays: Number(e.target.value) })} />
            </Field>
          </div>
        </Section>

        <div id="security" className="scroll-mt-8">
          <Section title="Security">
            <div className="grid gap-6 md:grid-cols-2">
              <Field label="Allowed domains" htmlFor="dom" hint="One per line, e.g. mystore.com or *.mystore.com. Empty means any website can use the public key.">
                <Textarea id="dom" rows={4} value={domains} onChange={(e) => setDomains(e.target.value)} placeholder={"mystore.com\n*.mystore.com\nlocalhost"} className="font-mono text-[13px]" />
              </Field>
              <div className="space-y-4">
                <Field label="Messages per visitor per minute" htmlFor="rl">
                  <Input id="rl" type="number" min={0} value={s.security.rateLimitPerMinute} onChange={(e) => up("security", { rateLimitPerMinute: Number(e.target.value) })} />
                </Field>
                <Switch checked={s.security.allowVisitorUploads} onChange={(v) => up("security", { allowVisitorUploads: v })} label="Let visitors attach documents" description="Uploaded files are only searchable inside that visitor's own conversation." />
              </div>
            </div>
          </Section>
        </div>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[8px] border border-danger/30 bg-danger-soft/40 p-6">
          <div>
            <h2 className="font-semibold text-danger">Delete project</h2>
            <p className="text-[13px] text-muted-foreground">Removes its knowledge, conversations and keys. Websites using it stop working.</p>
          </div>
          <Button variant="danger" onClick={del}>Delete project</Button>
        </section>
      </div>
    </>
  );
}
