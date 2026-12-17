"use client";

import { ArrowUpRight, Bot, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, timeAgo, useApi } from "@/lib/client";
import { Button, Empty, Field, Input, Modal, PageHeader, Spinner } from "./ui";

type P = { id: string; name: string; theme: string; sources: number; conversations: number; last_chat: string | null; created_at: string };

const swatch: Record<string, string> = { signal: "#FFC72C", cobalt: "#3346F5", midnight: "#0F1222", paper: "#111111", glass: "#0E6BFF", bloom: "#BF2C62", forest: "#1F7A5A" };

export function ProjectsHome() {
  const { data, loading } = useApi<{ projects: P[] }>("/api/projects");
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (params.get("new")) setOpen(true);
  }, [params]);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>("/api/projects", { method: "POST", json: { name: new FormData(e.currentTarget).get("name") } });
      router.push(`/dashboard/${id}/knowledge`);
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  }

  const projects = data?.projects ?? [];
  return (
    <>
      <PageHeader
        title="Projects"
        description="Each project is one assistant with its own knowledge, look and keys. Most people make one per website or app."
        actions={<Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New project</Button>}
      />
      {loading ? (
        <Spinner />
      ) : projects.length === 0 ? (
        <div className="rounded-[8px] border border-dashed border-border bg-card">
          <Empty icon={<Bot className="h-6 w-6" />} title="Create your first assistant" action={<Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New project</Button>}>
            Name it after the website or app it will live in. You'll add knowledge next.
          </Empty>
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-[8px] border border-border bg-card">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/dashboard/${p.id}`} className="group flex items-center gap-4 px-5 py-4 transition hover:bg-muted/50">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[5px] border-foreground" style={{ background: swatch[p.theme] ?? swatch.signal }}>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="text-[13px] text-muted-foreground">
                    {p.sources} {p.sources === 1 ? "source" : "sources"}, {p.conversations} {p.conversations === 1 ? "conversation" : "conversations"}
                    {p.last_chat ? `, last chat ${timeAgo(p.last_chat)}` : ""}
                  </span>
                </span>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="New project">
        <form onSubmit={create} className="space-y-5">
          <Field label="Project name" htmlFor="pname" hint="Shown as the assistant's name until you change it on the Appearance page.">
            <Input id="pname" name="name" required autoFocus placeholder="e.g. Brewline Coffee website" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={busy}>Create project</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
