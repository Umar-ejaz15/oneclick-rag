"use client";

import { Download, Search, Trash2, UserRound } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { api, timeAgo, useApi } from "@/lib/client";
import { Button, Empty, Input, PageHeader, Spinner } from "./ui";

type Lead = { id: string; name: string | null; email: string; phone: string | null; note: string | null; trigger: string; conversation_id: string | null; created_at: string; first_question: string | null };

const TRIGGER: Record<string, string> = { before: "Before chatting", after: "After a few answers", fallback: "When unanswered" };

export function Leads({ projectId }: { projectId: string; publicKey?: string }) {
  const { data, refresh } = useApi<{ leads: Lead[] }>(`/api/projects/${projectId}/leads`);
  const [query, setQuery] = useState("");
  const base = `/dashboard/${projectId}`;
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.leads ?? []).filter((l) => !q || `${l.name} ${l.email} ${l.phone} ${l.first_question}`.toLowerCase().includes(q));
  }, [data, query]);

  const remove = async (id: string) => {
    if (!confirm("Delete this lead? This can't be undone.")) return;
    await api(`/api/projects/${projectId}/leads?leadId=${id}`, { method: "DELETE" });
    toast.success("Lead deleted");
    refresh();
  };

  return (
    <>
      <PageHeader
        title="Leads"
        description="Contact details visitors left in the chat. Turn the form on in Settings, Lead capture."
        actions={
          <a href={`/api/projects/${projectId}/leads?format=csv`} className="inline-flex h-10 items-center gap-2 rounded-[6px] border border-border bg-card px-4 text-sm font-semibold hover:border-foreground/25">
            <Download className="h-4 w-4" /> Export CSV
          </a>
        }
      />
      {!data ? (
        <Spinner />
      ) : data.leads.length === 0 ? (
        <div className="rounded-[8px] border border-border bg-card">
          <Empty
            icon={<UserRound className="h-5 w-5" />}
            title="No leads yet"
            action={
              <Link href={`${base}/settings#leads`} className="inline-flex h-10 items-center rounded-[6px] bg-primary px-4 text-sm font-semibold text-primary-foreground">
                Set up lead capture
              </Link>
            }
          >
            Ask for an email before the chat, after a few answers, or only when the assistant can't help.
          </Empty>
        </div>
      ) : (
        <div className="rounded-[8px] border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
            <label className="relative w-full max-w-xs">
              <span className="sr-only">Search leads</span>
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email or question" className="pl-9" />
            </label>
            <p className="text-[13px] text-muted-foreground">
              {rows.length} of {data.leads.length}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13.5px]">
              <thead className="border-b border-border text-[12.5px] text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Person</th>
                  <th className="px-3 py-3 font-semibold">First question</th>
                  <th className="px-3 py-3 font-semibold">Asked</th>
                  <th className="px-3 py-3 font-semibold">When</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((l) => (
                  <tr key={l.id} className="align-top">
                    <td className="px-5 py-3">
                      <p className="font-semibold">{l.name || "No name"}</p>
                      <a href={`mailto:${l.email}`} className="text-[13px] underline-offset-2 hover:underline">{l.email}</a>
                      {l.phone && <p className="text-[12.5px] text-muted-foreground">{l.phone}</p>}
                    </td>
                    <td className="max-w-[320px] px-3 py-3">
                      {l.first_question ? (
                        l.conversation_id ? (
                          <Link href={`/dashboard/${projectId}/conversations?c=${l.conversation_id}`} className="line-clamp-2 hover:underline">
                            {l.first_question}
                          </Link>
                        ) : (
                          <span className="line-clamp-2">{l.first_question}</span>
                        )
                      ) : (
                        <span className="text-muted-foreground">–</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{TRIGGER[l.trigger] ?? l.trigger}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted-foreground" title={new Date(l.created_at).toLocaleString()}>{timeAgo(l.created_at)}</td>
                    <td className="px-5 py-3 text-right">
                      <Button size="icon" variant="ghost" onClick={() => remove(l.id)} aria-label={`Delete lead ${l.email}`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
