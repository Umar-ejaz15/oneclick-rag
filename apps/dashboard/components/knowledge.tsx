"use client";

import {
  AlertCircle,
  Braces,
  Database,
  FileText,
  Globe,
  ListTree,
  NotebookPen,
  RefreshCw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, fmt, timeAgo, useApi } from "@/lib/client";
import type { SourceRow } from "@/lib/types";
import { SavedAnswers } from "./saved-answers";
import { Badge, Button, cn, Empty, Field, Input, Modal, MoreOptions, PageHeader, Segmented, Select, Spinner, Tabs, Textarea } from "./ui";

type Tab = "files" | "website" | "text" | "api" | "database";

/** When to use each kind of source, in one sentence */
const TAB_HELP: Record<Tab, string> = {
  website: "Start here. Most assistants need nothing else: every public page of your site is read and kept up to date daily.",
  files: "For documents that aren't on your website: manuals, price lists, policies as PDF, Word, Markdown or CSV.",
  text: "For facts that aren't written anywhere yet: holiday hours, internal rules, a quick FAQ. Type or paste them here.",
  api: "For data that changes all day, like products, stock or listings. Point it at a URL that returns JSON; it re-reads it on a schedule. Skip this if your website already shows that data.",
  database: "Same as live data, read straight from your database. Only for developers; use a read-only login.",
};

const typeIcon: Record<string, typeof FileText> = {
  file: FileText,
  text: NotebookPen,
  website: Globe,
  api: Braces,
  postgres: Database,
  mysql: Database,
  mongodb: Database,
};

const INTERVALS = [
  { v: 0, l: "Off" },
  { v: 15, l: "Every 15 min" },
  { v: 60, l: "Hourly" },
  { v: 360, l: "Every 6 hours" },
  { v: 1440, l: "Daily" },
];

const SYNCABLE = new Set(["website", "api", "postgres", "mysql", "mongodb"]);

function SourcesView({ projectId }: { projectId: string }) {
  const base = `/api/projects/${projectId}`;
  const busy = (d: { sources: SourceRow[] }) => d.sources.some((s) => s.status === "queued" || s.status === "processing");
  const { data, loading, refresh } = useApi<{ sources: SourceRow[] }>(`${base}/sources`, { poll: busy, interval: 1500 });
  const { data: proj } = useApi<{ resolved: { fullContextBudget: number } }>(base);
  const [tab, setTab] = useState<Tab>("website");
  const [tree, setTree] = useState<SourceRow | null>(null);
  const sources = data?.sources ?? [];
  const tokens = sources.reduce((n, s) => n + (s.token_count || 0), 0);
  const budget = proj?.resolved.fullContextBudget ?? 24000;

  const add = async (body: unknown) => {
    await api(`${base}/sources`, { method: "POST", json: body });
    toast.success("Added. Indexing has started.");
    refresh();
  };

  return (
    <>
      <section className="mb-8 rounded-[8px] border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <h2 className="text-[15px] font-semibold">Add knowledge</h2>
          <Segmented<Tab>
            value={tab}
            onChange={setTab}
            options={[
              { value: "website", label: "Website" },
              { value: "files", label: "Files" },
              { value: "text", label: "Extra info" },
              { value: "api", label: "Live data (API)" },
              { value: "database", label: "Database" },
            ]}
          />
        </div>
        <div className="p-5 sm:p-6">
          <p className="mb-4 max-w-[70ch] text-[13.5px] text-muted-foreground">{TAB_HELP[tab]}</p>
          {tab === "files" && <FilesForm base={base} onDone={refresh} />}
          {tab === "website" && <WebsiteForm onAdd={add} />}
          {tab === "text" && <TextForm onAdd={add} />}
          {tab === "api" && <ApiForm onAdd={add} />}
          {tab === "database" && <DatabaseForm onAdd={add} />}
        </div>
      </section>

      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Sources</h2>
          {sources.length > 0 && (
            <p className="text-[13px] text-muted-foreground">
              About {fmt(tokens)} tokens in total.{" "}
              {tokens <= budget
                ? "That fits in the model's context, so Smart mode reads everything in full."
                : "Too much to read at once, so Smart mode navigates each document's table of contents."}
            </p>
          )}
        </div>
      </div>

      {loading ? (
        <Spinner />
      ) : sources.length === 0 ? (
        <div className="rounded-[8px] border border-dashed border-border bg-card">
          <Empty icon={<UploadCloud className="h-6 w-6" />} title="No knowledge yet">
            Upload a PDF or add your website above. The assistant can answer questions a few seconds after indexing finishes.
          </Empty>
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-[8px] border border-border bg-card">
          {sources.map((s) => (
            <SourceItem key={s.id} s={s} base={base} onChange={refresh} onTree={() => setTree(s)} />
          ))}
        </ul>
      )}

      <Modal open={!!tree} onClose={() => setTree(null)} title={tree ? `Structure of ${tree.name}` : ""} wide>
        {tree && <TreeView base={base} source={tree} />}
      </Modal>
    </>
  );
}

function SourceItem({ s, base, onChange, onTree }: { s: SourceRow; base: string; onChange: () => void; onTree: () => void }) {
  const Icon = typeIcon[s.type] ?? FileText;
  const [working, setWorking] = useState(false);
  const busy = s.status === "queued" || s.status === "processing";
  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setWorking(true);
    try {
      await fn();
      if (ok) toast.success(ok);
      onChange();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setWorking(false);
    }
  };
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-[6px] bg-muted text-muted-foreground">
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-semibold">{s.name}</p>
            <Badge tone={s.status} pulse={busy}>
              {s.status === "ready" ? "Ready" : s.status === "error" ? "Failed" : s.status === "queued" ? "Queued" : "Indexing"}
            </Badge>
          </div>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {s.status === "error" ? (
              <span className="inline-flex items-start gap-1 text-danger"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{s.error}</span>
            ) : busy ? (
              s.progress ?? "Working"
            ) : (
              <>
                {fmt(s.doc_count)} {s.doc_count === 1 ? "document" : "documents"}, {fmt(s.section_count)} {s.section_count === 1 ? "section" : "sections"}, {fmt(s.chunk_count)} {s.chunk_count === 1 ? "passage" : "passages"}
                <span className="text-muted-foreground/60"> · </span>synced {timeAgo(s.last_synced_at)}
              </>
            )}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 pl-[54px] sm:pl-0">
        {SYNCABLE.has(s.type) && (
          <Select
            aria-label="Auto sync"
            className="h-8 w-[140px] text-[13px]"
            value={s.sync_interval_minutes}
            onChange={(e) => act(() => api(`${base}/sources/${s.id}`, { method: "PATCH", json: { syncIntervalMinutes: Number(e.target.value) } }), "Auto sync updated")}
          >
            {INTERVALS.map((i) => (
              <option key={i.v} value={i.v}>{i.v ? `Sync ${i.l.toLowerCase()}` : "Auto sync off"}</option>
            ))}
          </Select>
        )}
        <Button size="sm" variant="ghost" onClick={onTree} disabled={s.status !== "ready"} title="See the table of contents the AI reasons over">
          <ListTree className="h-4 w-4" /> Structure
        </Button>
        <Button size="sm" variant="ghost" disabled={busy || working} onClick={() => act(() => api(`${base}/sources/${s.id}`, { method: "POST" }), "Re-sync started")} aria-label="Re-sync">
          <RefreshCw className={cn("h-4 w-4", busy && "animate-spin")} />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={working}
          onClick={() => confirm(`Remove "${s.name}" and everything indexed from it?`) && act(() => api(`${base}/sources/${s.id}`, { method: "DELETE" }), "Source removed")}
          aria-label="Delete"
          className="hover:text-danger"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </li>
  );
}

function FilesForm({ base, onDone }: { base: string; onDone: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const upload = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setBusy(true);
    const form = new FormData();
    list.forEach((f) => form.append("files", f));
    try {
      const r = await api<{ ids: string[]; errors: string[] }>(`${base}/sources`, { method: "POST", body: form });
      if (r.ids.length) toast.success(`${r.ids.length} ${r.ids.length === 1 ? "file" : "files"} added. Indexing has started.`);
      r.errors.forEach((e) => toast.error(e));
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        upload(e.dataTransfer.files);
      }}
      className={cn(
        "flex flex-col items-center justify-center rounded-[8px] border-2 border-dashed px-6 py-10 text-center transition",
        drag ? "border-primary bg-primary-soft" : "border-border bg-background",
      )}
    >
      <UploadCloud className="mb-3 h-8 w-8 text-primary" />
      <p className="font-semibold">Drop files here</p>
      <p className="mt-1 text-sm text-muted-foreground">PDF, Word, Markdown, text, HTML, CSV or JSON, up to 25 MB each</p>
      <Button className="mt-4" variant="primary" loading={busy} onClick={() => ref.current?.click()}>Choose files</Button>
      <input ref={ref} type="file" multiple hidden accept=".pdf,.docx,.md,.markdown,.txt,.html,.htm,.csv,.json" onChange={(e) => e.target.files && upload(e.target.files)} />
    </div>
  );
}

function useSubmit(onAdd: (b: unknown) => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const run = async (body: unknown, reset?: () => void) => {
    setBusy(true);
    try {
      await onAdd(body);
      reset?.();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

function WebsiteForm({ onAdd }: { onAdd: (b: unknown) => Promise<void> }) {
  const { busy, run } = useSubmit(onAdd);
  const [url, setUrl] = useState("");
  const [max, setMax] = useState(0);
  const [interval, setInterval] = useState(1440);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const full = /^https?:\/\//i.test(url) ? url : `https://${url}`;
        run({ type: "website", config: { url: full, ...(max ? { maxPages: max } : {}) }, syncIntervalMinutes: interval }, () => setUrl(""));
      }}
    >
      <Field label="Website address" htmlFor="wurl" hint="We read the sitemap and follow links on the same site, skipping menus and footers. Give a deeper address like yoursite.com/docs to read only that part.">
        <div className="flex gap-2">
          <Input id="wurl" required placeholder="yourstore.com" value={url} onChange={(e) => setUrl(e.target.value.trim())} />
          <Button type="submit" variant="primary" loading={busy}>Add website</Button>
        </div>
      </Field>
      <MoreOptions label="Page limit and re-sync">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Page limit" htmlFor="wmax" hint="Leave empty for automatic (100 pages, 40 on Vercel).">
            <Input id="wmax" type="number" min={1} max={500} placeholder="Automatic" value={max || ""} onChange={(e) => setMax(Number(e.target.value))} />
          </Field>
          <Field label="Re-sync" htmlFor="wint" hint="Only changed pages are re-indexed.">
            <Select id="wint" value={interval} onChange={(e) => setInterval(Number(e.target.value))}>
              {INTERVALS.map((i) => <option key={i.v} value={i.v}>{i.v ? i.l : "Never"}</option>)}
            </Select>
          </Field>
        </div>
      </MoreOptions>
    </form>
  );
}

function TextForm({ onAdd }: { onAdd: (b: unknown) => Promise<void> }) {
  const { busy, run } = useSubmit(onAdd);
  const [text, setText] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ type: "text", config: { text } }, () => setText(""));
      }}
    >
      <Field label="Content" htmlFor="ttext" hint="Paste anything: FAQs, policies, opening hours. Headings (## Returns) become sections; the first line becomes the title.">
        <Textarea id="ttext" required rows={7} placeholder={"## Opening hours\nMonday to Saturday, 9am to 9pm.\n\n## Contact\nWhatsApp 0300 1234567"} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={busy}>Add text</Button>
      </div>
    </form>
  );
}

function ApiForm({ onAdd }: { onAdd: (b: unknown) => Promise<void> }) {
  const { busy, run } = useSubmit(onAdd);
  const [c, setC] = useState({ url: "", dataPath: "", idField: "", urlTemplate: "", authHeader: "", excludeFields: "" });
  const [interval, setInterval] = useState(1440);
  const set = (k: keyof typeof c) => (e: React.ChangeEvent<HTMLInputElement>) => setC({ ...c, [k]: e.target.value });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ type: "api", config: c, syncIntervalMinutes: interval }, () => setC({ ...c, url: "" }));
      }}
    >
      <Field label="Endpoint" htmlFor="aurl" hint="Any URL that returns JSON records (products, FAQs, listings). We find the list, the ID and the link fields automatically.">
        <div className="flex gap-2">
          <Input id="aurl" required type="url" placeholder="https://yourapp.com/api/products" value={c.url} onChange={set("url")} />
          <Button type="submit" variant="primary" loading={busy}>Connect</Button>
        </div>
      </Field>
      <MoreOptions label="Login, fields and re-sync">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Authorization header" htmlFor="aauth" hint="For private APIs.">
            <Input id="aauth" placeholder="Bearer eyJ..." value={c.authHeader} onChange={set("authHeader")} />
          </Field>
          <Field label="Re-sync" htmlFor="aint">
            <Select id="aint" value={interval} onChange={(e) => setInterval(Number(e.target.value))}>
              {INTERVALS.map((i) => <option key={i.v} value={i.v}>{i.v ? i.l : "Never"}</option>)}
            </Select>
          </Field>
          <Field label="Data path" htmlFor="apath" hint="Where the list is, like data.items. Found automatically.">
            <Input id="apath" placeholder="Automatic" value={c.dataPath} onChange={set("dataPath")} />
          </Field>
          <Field label="ID field" htmlFor="aid" hint="Spots changed and deleted records.">
            <Input id="aid" placeholder="Automatic" value={c.idField} onChange={set("idField")} />
          </Field>
          <Field label="Link for each record" htmlFor="atpl" hint="Use {field} placeholders.">
            <Input id="atpl" placeholder="https://yourapp.com/products/{slug}" value={c.urlTemplate} onChange={set("urlTemplate")} />
          </Field>
          <Field label="Fields to leave out" htmlFor="aex" hint="Passwords, tokens and card numbers are always left out.">
            <Input id="aex" placeholder="internal_notes, cost_price" value={c.excludeFields} onChange={set("excludeFields")} />
          </Field>
        </div>
      </MoreOptions>
    </form>
  );
}

function DatabaseForm({ onAdd }: { onAdd: (b: unknown) => Promise<void> }) {
  const { busy, run } = useSubmit(onAdd);
  const [c, setC] = useState({ connectionString: "", tables: "", maxRows: 2000, excludeFields: "", urlTemplate: "" });
  const [interval, setInterval] = useState(1440);
  const kind = /^mongodb/i.test(c.connectionString) ? "MongoDB" : /^(mysql|mariadb)/i.test(c.connectionString) ? "MySQL" : /^postgres/i.test(c.connectionString) ? "PostgreSQL" : null;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ type: "database", config: c, syncIntervalMinutes: interval }, () => setC({ ...c, connectionString: "" }));
      }}
    >
      <Field
        label={<>Connection string {kind && <Badge className="ml-1.5" tone="ready">{kind}</Badge>}</>}
        htmlFor="dconn"
        hint="PostgreSQL (Supabase, Neon), MySQL or MongoDB, detected from the address. Use a read-only user; the password stays on your server. Every table is read unless you pick some."
      >
        <div className="flex gap-2">
          <Input id="dconn" required placeholder="postgres://reader:password@host:5432/shop" value={c.connectionString} onChange={(e) => setC({ ...c, connectionString: e.target.value.trim() })} className="font-mono text-[13px]" />
          <Button type="submit" variant="primary" loading={busy}>Connect</Button>
        </div>
      </Field>
      <MoreOptions label="Tables, columns and re-sync">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={kind === "MongoDB" ? "Collections" : "Tables"} htmlFor="dtables" hint="Comma separated. Empty reads all (up to 30).">
            <Input id="dtables" placeholder="products, faqs" value={c.tables} onChange={(e) => setC({ ...c, tables: e.target.value })} />
          </Field>
          <Field label="Rows per table" htmlFor="drows">
            <Input id="drows" type="number" min={1} max={50000} value={c.maxRows} onChange={(e) => setC({ ...c, maxRows: Number(e.target.value) })} />
          </Field>
          <Field label="Columns to leave out" htmlFor="dex" hint="Password, token and card columns are always left out.">
            <Input id="dex" placeholder="cost_price, internal_notes" value={c.excludeFields} onChange={(e) => setC({ ...c, excludeFields: e.target.value })} />
          </Field>
          <Field label="Link for each row" htmlFor="dtpl">
            <Input id="dtpl" placeholder="https://shop.com/products/{slug}" value={c.urlTemplate} onChange={(e) => setC({ ...c, urlTemplate: e.target.value })} />
          </Field>
          <Field label="Re-sync" htmlFor="dint" hint="Only changed rows are re-indexed.">
            <Select id="dint" value={interval} onChange={(e) => setInterval(Number(e.target.value))}>
              {INTERVALS.map((i) => <option key={i.v} value={i.v}>{i.v ? i.l : "Never"}</option>)}
            </Select>
          </Field>
        </div>
      </MoreOptions>
    </form>
  );
}

type TreeDoc = { id: string; title: string; url: string | null; token_count: number; sections: { id: string; title: string; summary: string; depth: number; token_count: number }[] };

function TreeView({ base, source }: { base: string; source: SourceRow }) {
  const { data, loading } = useApi<{ documents: TreeDoc[] }>(`${base}/sources/${source.id}/tree`);
  if (loading) return <Spinner />;
  const docs = data?.documents ?? [];
  return (
    <div>
      <p className="mb-5 text-sm text-muted-foreground">
        This is the table of contents the AI reads during tree reasoning. It picks sections from here, then reads only those, instead of searching for similar-looking text.
      </p>
      <div className="space-y-5">
        {docs.map((d) => (
          <div key={d.id}>
            <p className="flex items-baseline justify-between gap-3 font-semibold">
              <span className="truncate">{d.title}</span>
              <span className="shrink-0 text-xs font-normal text-muted-foreground">{fmt(d.token_count)} tokens</span>
            </p>
            {d.sections.length === 1 && d.sections[0].title === d.title && <p className="mt-1 truncate text-[12.5px] text-muted-foreground">{d.sections[0].summary}</p>}
            <ul className="mt-2 border-l-2 border-border empty:hidden">
              {d.sections.filter((s) => !(d.sections.length === 1 && s.title === d.title)).map((s) => (
                <li key={s.id} className="py-1 pr-2 text-[13.5px]" style={{ paddingLeft: 14 + s.depth * 18 }}>
                  <span className="font-medium">{s.title}</span>
                  {s.summary && s.summary !== s.title && <span className="block truncate text-[12.5px] text-muted-foreground">{s.summary}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {docs.length === 200 && <p className="text-xs text-muted-foreground">Showing the first 200 documents.</p>}
      </div>
    </div>
  );
}

export function Knowledge({ projectId }: { projectId: string }) {
  const [view, setView] = useState<"sources" | "answers">("sources");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "answers") setView("answers");
  }, []);
  const { data } = useApi<{ pairs: unknown[] }>(`/api/projects/${projectId}/qa`);
  return (
    <>
      <PageHeader
        title="Knowledge"
        description="Everything your assistant knows. Documents are indexed three ways (table of contents, vectors, keywords). Saved answers are used word for word, before any search."
      />
      <Tabs
        className="mb-6"
        value={view}
        onChange={(v) => {
          setView(v);
          window.history.replaceState(null, "", v === "answers" ? "?tab=answers" : "?");
        }}
        tabs={[
          { value: "sources", label: "Sources" },
          { value: "answers", label: "Saved answers", count: data?.pairs.length },
        ]}
      />
      {view === "sources" ? <SourcesView projectId={projectId} /> : <SavedAnswers projectId={projectId} />}
    </>
  );
}
