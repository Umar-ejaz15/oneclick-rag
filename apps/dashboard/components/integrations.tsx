"use client";

import { CheckCircle2, ExternalLink, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, timeAgo, useApi } from "@/lib/client";
import { WEBHOOK_EVENTS, type ProjectSettings, type WebhookEvent } from "@/lib/types";
import { Badge, Button, Code, CopyButton, Field, Input, PageHeader, Section, Segmented, Spinner, Switch } from "./ui";

type Delivery = { id: string; event: string; status: number | null; ok: boolean; error: string | null; ms: number; created_at: string };

export function Integrations({ projectId, publicKey }: { projectId: string; publicKey: string }) {
  const { data } = useApi<{ project: { settings: ProjectSettings } }>(`/api/projects/${projectId}`);
  const deliveries = useApi<{ deliveries: Delivery[] }>(`/api/projects/${projectId}/webhooks`);
  const [s, setS] = useState<ProjectSettings["integrations"] | null>(null);
  const [origin, setOrigin] = useState("");
  const [client, setClient] = useState<"claude" | "cursor" | "curl">("claude");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    if (data && !s) setS(data.project.settings.integrations);
  }, [data, s]);
  if (!s) return <Spinner />;

  const mcpUrl = `${origin}/api/mcp?key=${publicKey}`;
  const llms = `${origin}/api/v1/llms?key=${publicKey}`;
  const save = async (next = s) => {
    // A signing secret is made for you the first time a URL is saved
    if (next.webhookUrl && !next.webhookSecret) {
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      next = { ...next, webhookSecret: "whsec_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("") };
      setS(next);
      toast.message("A signing secret was created. Copy it now: it's hidden after you leave this page.", { duration: 8000 });
    }
    setBusy(true);
    try {
      const r = await api<{ project: { settings: ProjectSettings } }>(`/api/projects/${projectId}`, { method: "PATCH", json: { settings: { integrations: next } } });
      setS(r.project.settings.integrations);
      toast.success("Saved");
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const toggleEvent = (e: WebhookEvent) => setS({ ...s, events: s.events.includes(e) ? s.events.filter((x) => x !== e) : [...s.events, e] });
  const test = async () => {
    if (!(await save())) return;
    setTesting(true);
    try {
      const r = await api<{ ok: boolean; status: number; error: string | null }>(`/api/projects/${projectId}/webhooks`, { method: "POST" });
      if (r.ok) toast.success(`Delivered (HTTP ${r.status})`);
      else toast.error(`Not delivered: ${r.error}`);
      deliveries.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setTesting(false);
    }
  };

  const snippets = {
    claude: `{
  "mcpServers": {
    "knowledge": {
      "type": "http",
      "url": "${mcpUrl}"
    }
  }
}`,
    cursor: `// .cursor/mcp.json
{
  "mcpServers": {
    "knowledge": { "url": "${mcpUrl}" }
  }
}`,
    curl: `curl -X POST "${mcpUrl}" \\
  -H "content-type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"ask","arguments":{"question":"How do refunds work?"}}}'`,
  };

  return (
    <>
      <PageHeader title="Integrations" description="Use the same knowledge outside the chat window: in AI tools, in other apps, and in your own systems." />
      <div className="space-y-6">
        <Section
          title="MCP server"
          description="Claude, Cursor and other AI tools can search this knowledge and ask it questions, with citations."
          aside={<Switch checked={s.mcpEnabled} onChange={(v) => { const next = { ...s, mcpEnabled: v }; setS(next); void save(next); }} label={<span className="sr-only">MCP server on</span>} />}
        >
          {s.mcpEnabled ? (
            <div className="space-y-4">
              <Field label="Server URL" htmlFor="mcpurl" hint="Uses your public key, so it can only read what the chat window can read.">
                <div className="flex gap-2">
                  <Input id="mcpurl" readOnly value={mcpUrl} className="font-mono text-[12.5px]" />
                  <CopyButton text={mcpUrl} label="Copy" className="shrink-0 border border-border bg-card px-3 hover:bg-muted" />
                </div>
              </Field>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-muted-foreground">Tools: <b className="text-foreground">search_knowledge</b>, <b className="text-foreground">ask</b>, <b className="text-foreground">list_documents</b></p>
                <Segmented value={client} onChange={setClient} options={[{ value: "claude", label: "Claude" }, { value: "cursor", label: "Cursor" }, { value: "curl", label: "curl" }]} />
              </div>
              <Code code={snippets[client]} lang={client === "curl" ? "bash" : "json"} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Off. AI tools can't reach this project.</p>
          )}
        </Section>

        <Section title="llms.txt" description="A plain Markdown index of your knowledge, in the llms.txt format AI crawlers and agents read.">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { label: "Index (llms.txt)", url: llms },
              { label: "Full text (llms-full.txt)", url: `${llms}&full=1` },
            ].map((l) => (
              <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-[6px] border border-border px-4 py-3 text-sm font-semibold hover:border-foreground/30">
                {l.label} <ExternalLink className="h-4 w-4 text-muted-foreground" />
              </a>
            ))}
          </div>
          <p className="mt-3 text-[12.5px] text-muted-foreground">To serve it as yoursite.com/llms.txt, add a rewrite on your site that points to the index URL.</p>
        </Section>

        <Section
          title="Webhooks"
          description="We POST a JSON event to your URL. Connect Slack, Zapier, Make, n8n or your CRM."
          aside={<Button variant="primary" onClick={() => save()} loading={busy}>Save</Button>}
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <Field label="Endpoint URL" htmlFor="whurl">
                <Input id="whurl" value={s.webhookUrl} onChange={(e) => setS({ ...s, webhookUrl: e.target.value })} placeholder="https://hooks.zapier.com/…" className="font-mono text-[13px]" />
              </Field>
              <Field label="Signing secret" htmlFor="whsec" hint="Each request carries x-oneclick-signature: sha256=HMAC(secret, body). Check it to know the event came from here.">
                <div className="flex gap-2">
                  <Input id="whsec" type={s.webhookSecret.includes("••••") ? "password" : "text"} autoComplete="off" value={s.webhookSecret} onChange={(e) => setS({ ...s, webhookSecret: e.target.value })} placeholder="Created for you when you save" className="font-mono text-[12.5px]" />
                  {s.webhookSecret && !s.webhookSecret.includes("••••") && <CopyButton text={s.webhookSecret} label="Copy" className="shrink-0 border border-border bg-card px-3 hover:bg-muted" />}
                </div>
              </Field>
              <fieldset>
                <legend className="mb-2 text-[13px] font-semibold">Send these events</legend>
                <div className="space-y-2">
                  {WEBHOOK_EVENTS.map((e) => (
                    <label key={e.id} className="flex cursor-pointer items-start gap-3 text-sm">
                      <input type="checkbox" checked={s.events.includes(e.id)} onChange={() => toggleEvent(e.id)} className="mt-0.5 h-4 w-4 accent-[var(--foreground)]" />
                      <span>
                        <span className="font-medium">{e.label}</span>
                        <span className="ml-2 font-mono text-[12px] text-muted-foreground">{e.id}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <Button variant="outline" onClick={test} loading={testing} disabled={!s.webhookUrl}>Send a test event</Button>
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold">Recent deliveries</p>
              {!deliveries.data?.deliveries.length ? (
                <p className="rounded-[6px] border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted-foreground">No events sent yet.</p>
              ) : (
                <ul className="divide-y divide-border rounded-[6px] border border-border">
                  {deliveries.data.deliveries.map((d) => (
                    <li key={d.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                      {d.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-mint" aria-label="Delivered" /> : <XCircle className="h-4 w-4 shrink-0 text-danger" aria-label="Failed" />}
                      <span className="font-mono text-[12px]">{d.event}</span>
                      <span className="flex-1 truncate text-muted-foreground">{d.ok ? `${d.status} in ${d.ms} ms` : d.error}</span>
                      <span className="shrink-0 text-[12px] text-muted-foreground">{timeAgo(d.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="mt-6">
            <p className="mb-2 text-[13px] font-semibold">Example payload <Badge className="ml-1">lead.created</Badge></p>
            <Code
              lang="json"
              code={`{
  "event": "lead.created",
  "projectId": "${projectId}",
  "createdAt": "2026-12-18T09:30:00.000Z",
  "data": { "name": "Sara Khan", "email": "sara@example.com", "conversationId": "c_…", "firstQuestion": "Can I pay with PayPal?" }
}`}
            />
          </div>
        </Section>
      </div>
    </>
  );
}
