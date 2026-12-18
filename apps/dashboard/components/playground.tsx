"use client";

import { OneClickChat, type ChatMessage } from "@oneclick-rag/react";
import { useEffect, useState } from "react";
import { LineTag } from "./line";
import { Button, PageHeader } from "./ui";

export function Playground({ projectId, publicKey }: { projectId: string; publicKey: string }) {
  void projectId;
  return (
    <>
      <PageHeader title="Playground" description="Talk to your assistant exactly as visitors will. Each answer shows which sources it used and how it found them." />
      <ChatMode publicKey={publicKey} />
    </>
  );
}

function ChatMode({ publicKey }: { publicKey: string }) {
  const [origin, setOrigin] = useState("");
  const [last, setLast] = useState<ChatMessage | null>(null);
  const [key, setKey] = useState(0);
  useEffect(() => setOrigin(window.location.origin), []);
  if (!origin) return null;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="h-[680px] overflow-hidden rounded-[10px] border border-border bg-card">
        <OneClickChat
          key={key}
          apiKey={publicKey}
          baseUrl={origin}
          mode="inline"
          persist={false}
          themeOverrides={{ shadow: "none", border: "transparent", radius: 0 }}
          onMessage={setLast}
          style={{ height: "100%" }}
        />
      </div>
      <aside className="space-y-6">
        <div>
          <h3 className="mb-2 text-[13px] font-semibold">Last answer</h3>
          {!last ? (
            <p className="rounded-[8px] bg-muted/60 px-4 py-6 text-center text-[13px] text-muted-foreground">Ask a question to see how the answer was found.</p>
          ) : (
            <div className="space-y-3 rounded-[8px] border border-border bg-card p-4">
              {last.retrieval && (
                <>
                  <LineTag id={last.retrieval.strategy} label={last.retrieval.label} />
                  {last.retrieval.reason && <p className="text-[13px] leading-relaxed text-muted-foreground">{last.retrieval.reason}</p>}
                </>
              )}
              <div>
                <p className="mb-1.5 text-[12px] font-semibold text-muted-foreground">Cited</p>
                {last.sources?.length ? (
                  <ul className="space-y-2">
                    {last.sources.map((s) => (
                      <li key={s.id} className="text-[13px]">
                        <span className="tabular mr-1.5 inline-grid h-5 min-w-5 place-items-center rounded-full bg-foreground px-1 text-[11px] font-bold text-background">{s.index}</span>
                        <span className="font-medium">{s.title}</span>
                        {s.section && <span className="block pl-7 text-[12px] text-muted-foreground">{s.section}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-muted-foreground">No sources cited.</p>
                )}
              </div>
            </div>
          )}
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => { setKey((k) => k + 1); setLast(null); }}>Start over</Button>
        </div>
      </aside>
    </div>
  );
}

