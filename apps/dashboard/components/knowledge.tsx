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
import { Badge, Button, cn, Empty, Field, Input, Modal, PageHeader, Segmented, Select, Spinner, Switch, Tabs, Textarea } from "./ui";

type Tab = "files" | "website" | "text" | "api" | "database";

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
  const { data: proj } = useApi<{ project: { settings: { retrieval: { fullContextBudget: number; strategy: string } } } }>(base);
  const [tab, setTab] = useState<Tab>("files");
  const [tree, setTree] = useState<SourceRow | null>(null);
  const sources = data?.sources ?? [];
  const tokens = sources.reduce((n, s) => n + (s.token_count || 0), 0);
  const budget = proj?.project.settings.retrieval.fullContextBudget ?? 24000;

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
              { value: "files", label: "Files" },
              { value: "website", label: "Website" },
              { value: "text", label: "Text" },
              { value: "api", label: "JSON API" },
              { value: "database", label: "Database" },
            ]}
          />
        </div>
        <div className="p-5 sm:p-6">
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
                {fmt(s.doc_count)} {s.doc_count === 1 ? "document" : "documents"}, {fmt(s.section_count)} sections, {fmt(s.chunk_count)} passages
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
  const [max, setMax] = useState(25);
  const [path, setPath] = useState("");
  const [interval, setInterval] = useState(1440);
  return (
    <form
      className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]"
      onSubmit={(e) => {
        e.preventDefault();
        run({ type: "website", config: { url, maxPages: max, includePath: path }, syncIntervalMinutes: interval }, () => setUrl(""));
      }}
    >
      <Field label="Website address" htmlFor="wurl" hint="We follow links on the same site and read sitemap.xml if there is one. Menus and footers are skipped.">
        <Input id="wurl" required type="url" placeholder="https://yourstore.com" value={url} onChange={(e) => setUrl(e.target.value)} />
      </Field>
      <Field label="Page limit" htmlFor="wmax">
        <Input id="wmax" type="number" min={1} max={500} value={max} onChange={(e) => setMax(Number(e.target.value))} />
      </Field>
      <Field label="Keep it fresh" htmlFor="wint">
        <Select id="wint" value={interval} onChange={(e) => setInterval(Number(e.target.value))}>
          {INTERVALS.map((i) => <option key={i.v} value={i.v}>{i.v ? `Re-sync ${i.l.toLowerCase()}` : "Don't re-sync"}</option>)}
        </Select>
      </Field>
      <Field label="Only pages under this path (optional)" htmlFor="wpath" className="md:col-span-2">
        <Input id="wpath" placeholder="/docs" value={path} onChange={(e) => setPath(e.target.value)} />
      </Field>
      <div className="flex items-end justify-end">
        <Button type="submit" variant="primary" loading={busy}>Add website</Button>
      </div>
    </form>
  );
}

function TextForm({ onAdd }: { onAdd: (b: unknown) => Promise<void> }) {
  const { busy, run } = useSubmit(onAdd);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ type: "text", name, config: { text } }, () => {
          setName("");
          setText("");
        });
      }}
    >
      <Field label="Title" htmlFor="tname">
        <Input id="tname" placeholder="Opening hours and contact" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Content" htmlFor="ttext" hint="Markdown headings (## Returns) become sections the AI can navigate.">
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
  const [interval, setInterval] = useState(60);
  const set = (k: keyof typeof c) => (e: React.ChangeEvent<HTMLInputElement>) => setC({ ...c, [k]: e.target.value });
  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run({ type: "api", config: c, syncIntervalMinutes: interval }, () => setC({ ...c, url: "" }));
      }}
    >
      <Field label="Endpoint" htmlFor="aurl" hint="Any URL that returns a list of records as JSON. Each record becomes a document." className="md:col-span-2">
        <Input id="aurl" required type="url" placeholder="https://yourapp.com/api/products" value={c.url} onChange={set("url")} />
      </Field>
      <Field label="Data path (optional)" htmlFor="apath" hint="Where the list sits in the response, like data.items. Found automatically when empty.">
        <Input id="apath" placeholder="data.items" value={c.dataPath} onChange={set("dataPath")} />
      </Field>
      <Field label="ID field (optional)" htmlFor="aid" hint="Used to spot changed and deleted records between syncs.">
        <Input id="aid" placeholder="id" value={c.idField} onChange={set("idField")} />
      </Field>
      <Field label="Link for each record (optional)" htmlFor="atpl" hint="Use {field} placeholders. Shown as the source link in answers.">
        <Input id="atpl" placeholder="https://yourapp.com/products/{slug}" value={c.urlTemplate} onChange={set("urlTemplate")} />
      </Field>
      <Field label="Authorization header (optional)" htmlFor="aauth">
        <Input id="aauth" placeholder="Bearer eyJ..." value={c.authHeader} onChange={set("authHeader")} />
      </Field>
      <Field label="Fields to leave out (optional)" htmlFor="aex" hint="Comma separated. Password, token and card fields are always left out.">
        <Input id="aex" placeholder="internal_notes, cost_price" value={c.excludeFields} onChange={set("excludeFields")} />
      </Field>
      <Field label="Keep it fresh" htmlFor="aint">
        <Select id="aint" value={interval} onChange={(e) => setInterval(Number(e.target.value))}>
          {INTERVALS.map((i) => <option key={i.v} value={i.v}>{i.v ? `Re-sync ${i.l.toLowerCase()}` : "Don't re-sync"}</option>)}
        </Select>
      </Field>
      <div className="flex items-end justify-end md:col-span-2">
        <Button type="submit" variant="primary" loading={busy}>Connect API</Button>
      </div>
    </form>
  );
}

function DatabaseForm({ onAdd }: { onAdd: (b: unknown) => Promise<void> }) {
  const { busy, run } = useSubmit(onAdd);
  const [kind, setKind] = useState<"postgres" | "mysql" | "mongodb">("postgres");
  const [c, setC] = useState({ connectionString: "", tables: "", database: "", maxRows: 2000, excludeFields: "", urlTemplate: "", ssl: false });
  const [interval, setInterval] = useState(60);
  const placeholder = {
    postgres: "postgres://user:password@localhost:5432/shop",
    mysql: "mysql://user:password@localhost:3306/shop",
    mongodb: "mongodb://localhost:27017/shop",
  }[kind];
  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run({ type: kind, config: c, syncIntervalMinutes: interval }, () => setC({ ...c, connectionString: "" }));
      }}
    >
      <Field label="Database" htmlFor="dkind">
        <Select id="dkind" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="postgres">PostgreSQL (also Supabase, Neon)</option>
          <option value="mysql">MySQL or MariaDB</option>
          <option value="mongodb">MongoDB (also Atlas)</option>
        </Select>
      </Field>
      <Field label="Keep it fresh" htmlFor="dint" hint="Only changed rows are re-indexed.">
        <Select id="dint" value={interval} onChange={(e) => setInterval(Number(e.target.value))}>
          {INTERVALS.map((i) => <option key={i.v} value={i.v}>{i.v ? `Re-sync ${i.l.toLowerCase()}` : "Don't re-sync"}</option>)}
        </Select>
      </Field>
      <Field label="Connection string" htmlFor="dconn" hint="Use a read-only database user. The password is stored on your server and never sent to the browser." className="md:col-span-2">
        <Input id="dconn" required placeholder={placeholder} value={c.connectionString} onChange={(e) => setC({ ...c, connectionString: e.target.value })} className="font-mono text-[13px]" />
      </Field>
      <Field label={kind === "mongodb" ? "Collections (optional)" : "Tables (optional)"} htmlFor="dtables" hint="Comma separated. Leave empty to read all of them.">
        <Input id="dtables" placeholder={kind === "mongodb" ? "products, faqs" : "products, faqs"} value={c.tables} onChange={(e) => setC({ ...c, tables: e.target.value })} />
      </Field>
      <Field label="Rows per table" htmlFor="drows">
        <Input id="drows" type="number" min={1} max={50000} value={c.maxRows} onChange={(e) => setC({ ...c, maxRows: Number(e.target.value) })} />
      </Field>
      <Field label="Columns to leave out (optional)" htmlFor="dex" hint="Password, token and card columns are always left out.">
        <Input id="dex" placeholder="cost_price, internal_notes" value={c.excludeFields} onChange={(e) => setC({ ...c, excludeFields: e.target.value })} />
      </Field>
      <Field label="Link for each row (optional)" htmlFor="dtpl">
        <Input id="dtpl" placeholder="https://shop.com/products/{slug}" value={c.urlTemplate} onChange={(e) => setC({ ...c, urlTemplate: e.target.value })} />
      </Field>
      {kind === "postgres" && (
        <div className="md:col-span-2">
          <Switch checked={c.ssl} onChange={(v) => setC({ ...c, ssl: v })} label="Use SSL" description="Needed for most hosted databases such as Supabase and Neon." />
        </div>
      )}
      <div className="flex justify-end md:col-span-2">
        <Button type="submit" variant="primary" loading={busy}>Connect database</Button>
      </div>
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
