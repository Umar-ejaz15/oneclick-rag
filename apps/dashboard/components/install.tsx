"use client";

import { Eye, EyeOff, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { Button, Code, CopyButton, PageHeader, Segmented, Spinner } from "./ui";

type Tab = "react" | "script" | "custom" | "api";

export function Install({ projectId }: { projectId: string }) {
  const { data, refresh } = useApi<{ project: { public_key: string; secret_key: string; name: string } }>(`/api/projects/${projectId}`);
  const [origin, setOrigin] = useState("http://localhost:3000");
  const [tab, setTab] = useState<Tab>("script");
  const [reveal, setReveal] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  if (!data) return <Spinner />;
  const { public_key: pk, secret_key: sk } = data.project;

  const rotate = async (type: "public" | "secret") => {
    if (!confirm(`Create a new ${type} key? The current one stops working immediately${type === "public" ? ", so update it in your app" : ""}.`)) return;
    await api(`/api/projects/${projectId}/keys`, { method: "POST", json: { type } });
    toast.success(`New ${type} key created`);
    refresh();
  };

  return (
    <>
      <PageHeader title="Install" description="Add the assistant to your app. The look and knowledge come from this dashboard, so you only install once." />

      <section className="mb-8 grid gap-3 md:grid-cols-2">
        <KeyRow label="Public key" hint="Safe in browser code. Identifies this project." value={pk} onRotate={() => rotate("public")} />
        <KeyRow
          label="Secret key"
          hint="Server only. Lets your backend upload documents and trigger syncs."
          value={reveal ? sk : `sk_${"•".repeat(28)}${sk.slice(-4)}`}
          copyValue={sk}
          onRotate={() => rotate("secret")}
          extra={
            <Button variant="ghost" size="icon" onClick={() => setReveal(!reveal)} aria-label={reveal ? "Hide secret key" : "Show secret key"}>
              {reveal ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          }
        />
      </section>

      <InstallCheck projectId={projectId} />

      <div className="mb-6">
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "script", label: "Any website" },
            { value: "react", label: "React and Next.js" },
            { value: "custom", label: "Custom design" },
            { value: "api", label: "Server API" },
          ]}
        />
      </div>

      {tab === "react" && (
        <ol className="space-y-8">
          <Step n={1} title="Install the package">
            <Code lang="terminal" code="npm install @oneclick-rag/react" />
            <p className="mt-2 text-[13px] text-muted-foreground">
              Until you publish it to npm, install it from this project folder: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12px]">npm install ../oneclick-rag/packages/react</code>
            </p>
          </Step>
          <Step n={2} title="Add the component to your root layout">
            <Code
              lang="app/layout.tsx"
              code={`import { OneClickChat } from "@oneclick-rag/react";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <OneClickChat
          apiKey="${pk}"
          baseUrl="${origin}"
        />
      </body>
    </html>
  );
}`}
            />
            <p className="mt-2 text-[13px] text-muted-foreground">That's all. Theme, greeting and starter questions come from the Appearance page.</p>
          </Step>
          <Step n={3} title="Optional: put it inside a page instead of floating">
            <Code
              lang="app/help/page.tsx"
              code={`<div style={{ height: 640 }}>
  <OneClickChat apiKey="${pk}" baseUrl="${origin}" mode="inline" />
</div>`}
            />
          </Step>
        </ol>
      )}

      {tab === "script" && (
        <ol className="space-y-8">
          <Step n={1} title="Paste this before the closing </body> tag">
            <Code lang="html" code={`<script src="${origin}/widget.js" data-key="${pk}" defer></script>`} />
            <p className="mt-2 text-[13px] text-muted-foreground">Works on WordPress, Shopify, Webflow, plain HTML, Laravel, Django and anything else that serves HTML.</p>
          </Step>
          <Step n={2} title="Optional settings">
            <Code
              lang="html"
              code={`<script src="${origin}/widget.js"
  data-key="${pk}"
  data-theme="midnight"        <!-- force a theme instead of the dashboard one -->
  data-color-scheme="auto"     <!-- light, dark or auto -->
  data-mode="inline"           <!-- inline needs data-target -->
  data-target="#help-chat"
  defer></script>`}
            />
          </Step>
          <Step n={3} title="Or start it yourself from JavaScript">
            <Code
              lang="javascript"
              code={`const chat = window.OneClickRAG.init({
  apiKey: "${pk}",
  baseUrl: "${origin}",
  themeOverrides: { primary: "#e11d48" },
});
// later: chat.destroy()`}
            />
          </Step>
        </ol>
      )}

      {tab === "custom" && (
        <div className="space-y-8">
          <p className="max-w-2xl text-[15px] text-muted-foreground">
            Five levels, from a colour change to a completely custom interface. Mix them freely. Anything set in code wins over the dashboard.
          </p>
          <Step n={1} title="Pick a built-in theme">
            <Code lang="tsx" code={`<OneClickChat apiKey="${pk}" baseUrl="${origin}" theme="midnight" colorScheme="auto" />`} />
          </Step>
          <Step n={2} title="Change any design token">
            <Code
              lang="tsx"
              code={`<OneClickChat
  apiKey="${pk}"
  baseUrl="${origin}"
  themeOverrides={{
    primary: "#e11d48",
    radius: 8,
    fontFamily: "inherit",
    launcherShape: "pill",
  }}
/>

/* or from your own CSS: every token is a variable */
.ocr-root { --ocr-primary: #e11d48; --ocr-radius: 8px; }`}
            />
          </Step>
          <Step n={3} title="Add your own classes to any part (Tailwind works)">
            <Code
              lang="tsx"
              code={`<OneClickChat
  apiKey="${pk}"
  baseUrl="${origin}"
  classNames={{
    panel: "shadow-2xl ring-1 ring-black/5",
    userMessage: "font-medium",
    suggestion: "hover:bg-rose-50",
  }}
/>`}
            />
          </Step>
          <Step n={4} title="Replace parts with your own components">
            <Code
              lang="tsx"
              code={`import { OneClickChat, type HeaderProps } from "@oneclick-rag/react";

function MyHeader({ title, onClose }: HeaderProps) {
  return (
    <div className="flex items-center justify-between bg-black px-4 py-3 text-white">
      <b>{title}</b>
      <button onClick={onClose}>Close</button>
    </div>
  );
}

<OneClickChat apiKey="${pk}" baseUrl="${origin}" components={{ Header: MyHeader }} />`}
            />
          </Step>
          <Step n={5} title="Go fully headless and build your own UI">
            <Code
              lang="tsx"
              code={`"use client";
import { useOneClickChat } from "@oneclick-rag/react";

export function MyChat() {
  const chat = useOneClickChat({ apiKey: "${pk}", baseUrl: "${origin}" });
  return (
    <div>
      {chat.messages.map((m) => (
        <p key={m.id}><b>{m.role}:</b> {m.content}</p>
      ))}
      <form onSubmit={(e) => { e.preventDefault(); chat.sendMessage(new FormData(e.currentTarget).get("q") as string); e.currentTarget.reset(); }}>
        <input name="q" placeholder="Ask…" />
        <button disabled={chat.status !== "idle"}>Send</button>
      </form>
    </div>
  );
}`}
            />
          </Step>
        </div>
      )}

      {tab === "api" && (
        <div className="space-y-8">
          <Step n={1} title="Upload a document from your backend">
            <Code lang="terminal" code={`curl -X POST ${origin}/api/v1/sources \\
  -H "Authorization: Bearer ${sk.slice(0, 10)}…" \\
  -F "file=@handbook.pdf"`} />
          </Step>
          <Step n={2} title="Re-sync right after your data changes">
            <p className="mb-3 text-[13px] text-muted-foreground">Call this after saving a product or editing a page, so the assistant knows within seconds. Without a body it re-syncs every website, API and database source.</p>
            <Code
              lang="javascript"
              code={`await fetch("${origin}/api/v1/sync", {
  method: "POST",
  headers: { Authorization: "Bearer " + process.env.ONECLICK_SECRET_KEY },
});`}
            />
          </Step>
          <Step n={3} title="Ask questions over HTTP (streams Server-Sent Events)">
            <Code
              lang="terminal"
              code={`curl -N -X POST ${origin}/api/v1/chat \\
  -H "x-api-key: ${pk}" \\
  -H "content-type: application/json" \\
  -d '{"message":"What is your refund policy?","conversationId":"c_test_123456"}'

# events: meta, retrieval, sources, delta (text), done`}
            />
          </Step>
          <p className="text-[13px] text-muted-foreground">
            Limit which websites can use your public key under <Link href={`/dashboard/${projectId}/settings#security`} className="font-medium text-primary hover:underline">Settings, Security</Link>.
          </p>
        </div>
      )}
    </>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="grid list-none gap-3 md:grid-cols-[36px_minmax(0,1fr)]">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-primary-soft text-[13px] font-bold text-primary">{n}</span>
      <div className="min-w-0">
        <h3 className="mb-3 font-semibold">{title}</h3>
        {children}
      </div>
    </li>
  );
}

function KeyRow({ label, hint, value, copyValue, onRotate, extra }: { label: string; hint: string; value: string; copyValue?: string; onRotate: () => void; extra?: React.ReactNode }) {
  return (
    <div className="rounded-[8px] border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[13px] font-semibold">{label}</p>
        <button onClick={onRotate} className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground"><RefreshCw className="h-3 w-3" /> New key</button>
      </div>
      <div className="flex items-center gap-1 rounded-[6px] bg-muted px-3 py-1.5">
        <code className="min-w-0 flex-1 truncate font-mono text-[12.5px]">{value}</code>
        {extra}
        <CopyButton text={copyValue ?? value} className="hover:bg-border" />
      </div>
      <p className="mt-2 text-[12.5px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function InstallCheck({ projectId }: { projectId: string }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  return (
    <form
      className="mb-8 rounded-[8px] border border-border bg-card p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setResult(null);
        try {
          setResult(await api<{ ok: boolean; message: string }>(`/api/projects/${projectId}/check-install`, { method: "POST", json: { url } }));
        } catch (x) {
          setResult({ ok: false, message: (x as Error).message });
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="chk" className="mb-1.5 block text-[13px] font-semibold">Already added it? Check a page</label>
      <div className="flex gap-2">
        <input id="chk" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourstore.com" className="h-10 w-full rounded-[6px] border border-border bg-background px-3 text-sm outline-none focus:border-foreground focus:ring-[3px] focus:ring-signal/60" />
        <Button type="submit" loading={busy} disabled={!url.trim()}>Check</Button>
      </div>
      {result && <p role="status" className={`mt-2 text-[13px] font-medium ${result.ok ? "text-mint" : "text-danger"}`}>{result.message}</p>}
    </form>
  );
}
