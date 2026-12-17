"use client";

import { MessageSquareQuote, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { api, timeAgo, useApi } from "@/lib/client";
import { Badge, Button, Empty, Field, Input, Modal, Spinner, Textarea } from "./ui";

type Pair = { id: string; question: string; answer: string; variants: string[]; hits: number; from_message_id: string | null; updated_at: string };

export function SavedAnswers({ projectId }: { projectId: string }) {
  const base = `/api/projects/${projectId}/qa`;
  const { data, refresh } = useApi<{ pairs: Pair[] }>(base);
  const [edit, setEdit] = useState<Pair | "new" | null>(null);
  const [query, setQuery] = useState("");
  const pairs = useMemo(() => {
    const q = query.toLowerCase().trim();
    return (data?.pairs ?? []).filter((p) => !q || `${p.question} ${p.answer} ${p.variants.join(" ")}`.toLowerCase().includes(q));
  }, [data, query]);

  const remove = async (p: Pair) => {
    if (!confirm(`Delete the saved answer to "${p.question}"?`)) return;
    await api(`${base}/${p.id}`, { method: "DELETE" });
    toast.success("Deleted");
    refresh();
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[60ch] text-[13.5px] text-muted-foreground">
          When a visitor's question matches one of these closely, this exact answer is sent, with no search and no AI. Use them for prices, policies and anything that must be worded precisely.
        </p>
        <Button variant="primary" onClick={() => setEdit("new")}><Plus className="h-4 w-4" /> Add answer</Button>
      </div>
      {!data ? (
        <Spinner />
      ) : data.pairs.length === 0 ? (
        <div className="rounded-[8px] border border-border bg-card">
          <Empty icon={<MessageSquareQuote className="h-5 w-5" />} title="No saved answers yet">
            Add one here, write one from a coverage gap in Insights, or click “Improve this answer” on any reply in the Inbox.
          </Empty>
        </div>
      ) : (
        <div className="rounded-[8px] border border-border bg-card">
          <div className="border-b border-border p-3">
            <label className="relative block max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search saved answers" className="pl-9" aria-label="Search saved answers" />
            </label>
          </div>
          <ul className="divide-y divide-border">
            {pairs.map((p) => (
              <li key={p.id} className="flex gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{p.question}</p>
                  {p.variants.length > 0 && <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground">Also matches: {p.variants.join(" · ")}</p>}
                  <p className="mt-1.5 line-clamp-2 text-[13.5px] text-muted-foreground">{p.answer}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                    <Badge tone={p.hits ? "ready" : "neutral"}>Used {p.hits} {p.hits === 1 ? "time" : "times"}</Badge>
                    {p.from_message_id && <Badge>From the Inbox</Badge>}
                    <span>Updated {timeAgo(p.updated_at)}</span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="icon" variant="ghost" onClick={() => setEdit(p)} aria-label={`Edit answer to ${p.question}`}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(p)} aria-label={`Delete answer to ${p.question}`}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </li>
            ))}
            {pairs.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">Nothing matches.</li>}
          </ul>
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === "new" ? "Add a saved answer" : "Edit saved answer"}>
        {edit && (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const body = {
                question: f.get("question"),
                answer: f.get("answer"),
                variants: String(f.get("variants") ?? "").split("\n").map((x) => x.trim()).filter(Boolean),
              };
              try {
                if (edit === "new") await api(base, { method: "POST", json: body });
                else await api(`${base}/${edit.id}`, { method: "PATCH", json: body });
                toast.success("Saved");
                setEdit(null);
                refresh();
              } catch (x) {
                toast.error((x as Error).message);
              }
            }}
          >
            <Field label="Question" htmlFor="qq"><Input id="qq" name="question" required defaultValue={edit === "new" ? "" : edit.question} placeholder="Do you ship to the UK?" /></Field>
            <Field label="Other wordings" htmlFor="qv" hint="One per line. Optional: similar questions match anyway.">
              <Textarea id="qv" name="variants" rows={2} defaultValue={edit === "new" ? "" : edit.variants.join("\n")} placeholder={"UK delivery?\nCan I order from London?"} />
            </Field>
            <Field label="Answer" htmlFor="qa" hint="Markdown works."><Textarea id="qa" name="answer" required rows={6} defaultValue={edit === "new" ? "" : edit.answer} /></Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
              <Button type="submit" variant="primary">Save</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
