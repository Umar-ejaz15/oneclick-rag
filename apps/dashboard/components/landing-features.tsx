"use client";

import { Check, Inbox, LineChart, MessageSquareQuote, Plug, ShieldCheck, UserRound } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";

const FEATURES = [
  {
    id: "grounding",
    icon: ShieldCheck,
    title: "Grounding score",
    text: "Every answer is checked against the passages it cites. Visitors see how much is backed by your content; you see it per question in Insights.",
  },
  {
    id: "inbox",
    icon: Inbox,
    title: "Talk to a person",
    text: "When the assistant can't help, visitors can ask for your team. You reply from the Inbox; the AI waits until you hand it back.",
  },
  {
    id: "leads",
    icon: UserRound,
    title: "Lead capture",
    text: "Ask for an email before the chat, after a few answers, or only when an answer isn't found. Every lead is linked to what they asked.",
  },
  {
    id: "insights",
    icon: LineChart,
    title: "Coverage gaps",
    text: "Similar questions are grouped, so you see what people ask most and what your content doesn't answer yet. Fix a gap in one click.",
  },
  {
    id: "answers",
    icon: MessageSquareQuote,
    title: "Saved answers",
    text: "For prices and policies, write the answer once. Similar questions get your exact words, before any search or AI.",
  },
  {
    id: "mcp",
    icon: Plug,
    title: "Works in AI tools",
    text: "Each project is an MCP server and an llms.txt, so Claude, Cursor and other agents can search the same knowledge.",
  },
] as const;

type Id = (typeof FEATURES)[number]["id"];

export function LandingFeatures() {
  const [active, setActive] = useState<Id>("grounding");
  const f = FEATURES.find((x) => x.id === active)!;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div role="tablist" aria-label="Features" className="flex flex-col">
        {FEATURES.map((x) => (
          <button
            key={x.id}
            role="tab"
            aria-selected={active === x.id}
            aria-controls="feature-panel"
            onClick={() => setActive(x.id)}
            onMouseEnter={() => setActive(x.id)}
            className={cn(
              "group flex items-start gap-4 border-l-[3px] px-5 py-4 text-left transition",
              active === x.id ? "border-signal bg-card" : "border-border hover:border-foreground/30",
            )}
          >
            <x.icon className={cn("mt-0.5 h-5 w-5 shrink-0", active === x.id ? "text-foreground" : "text-muted-foreground")} aria-hidden="true" />
            <span>
              <span className="block text-[16px] font-bold">{x.title}</span>
              <span className={cn("mt-1 block text-[14.5px] leading-relaxed text-muted-foreground", active === x.id ? "" : "line-clamp-1")}>{x.text}</span>
            </span>
          </button>
        ))}
      </div>
      <div id="feature-panel" role="tabpanel" aria-label={f.title} className="flex min-h-[380px] items-center justify-center rounded-[10px] bg-sign p-5 sm:p-8">
        <div key={active} className="w-full max-w-[440px] animate-[fade-up_.35s_cubic-bezier(.16,1,.3,1)]">
          {active === "grounding" && <GroundingDemo />}
          {active === "inbox" && <InboxDemo />}
          {active === "leads" && <LeadDemo />}
          {active === "insights" && <InsightsDemo />}
          {active === "answers" && <AnswersDemo />}
          {active === "mcp" && <McpDemo />}
        </div>
      </div>
    </div>
  );
}

const Card = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("rounded-[8px] bg-white p-4 text-[14px] text-[#1D1D1B] shadow-[0_20px_50px_-20px_rgba(0,0,0,.6)]", className)}>{children}</div>
);

function GroundingDemo() {
  const [hover, setHover] = useState<number | null>(null);
  const sentences = [
    { t: "Refunds are available for 14 days after payment.", ok: true, src: 1 },
    { t: "Email billing with your invoice number.", ok: true, src: 1 },
    { t: "The money reaches your card in 5 to 10 business days.", ok: true, src: 2 },
  ];
  return (
    <Card>
      <p className="mb-2 text-[12px] font-semibold text-[#6E7072]">Hover a sentence to see its source</p>
      <p className="leading-relaxed">
        {sentences.map((s, i) => (
          <span
            key={i}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            className={cn("cursor-default rounded px-0.5 transition", hover === i && "bg-[#FFC72C]/50")}
          >
            {s.t} <sup className="font-bold">[{s.src}]</sup>{" "}
          </span>
        ))}
      </p>
      <div className="mt-3 flex items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#0B7A47]/10 px-2 py-0.5 text-[12px] font-bold text-[#0B7A47]">
          <ShieldCheck className="h-3.5 w-3.5" /> 100% grounded
        </span>
        <span className="text-[12px] text-[#6E7072]">No extra AI call needed</span>
      </div>
      <div className="mt-3 space-y-1.5 border-t border-black/10 pt-3 text-[12.5px]">
        {["Billing and plans › Refunds", "Payments › Card refunds"].map((t, i) => (
          <p key={t} className={cn("rounded px-2 py-1 transition", hover !== null && sentences[hover].src === i + 1 ? "bg-[#FFC72C]/40" : "bg-black/[.04]")}>
            <b>[{i + 1}]</b> {t}
          </p>
        ))}
      </div>
    </Card>
  );
}

function InboxDemo() {
  const [step, setStep] = useState(0);
  return (
    <Card className="space-y-3">
      <p className="ml-auto w-fit max-w-[80%] rounded-[8px] bg-[#1D1D1B] px-3 py-2 text-white">Can I pay with PayPal?</p>
      <p className="w-fit max-w-[85%] text-[#3a3a37]">I couldn&apos;t find that in the help center.</p>
      {step === 0 ? (
        <button onClick={() => setStep(1)} className="inline-flex items-center gap-2 rounded-full border border-black/15 px-3 py-1.5 text-[13px] font-semibold hover:border-black/40">
          <UserRound className="h-4 w-4" /> Talk to a person
        </button>
      ) : (
        <>
          <p className="mx-auto w-fit rounded-full bg-black/5 px-3 py-1 text-[12px] text-[#6E7072]">I&apos;ve asked the team to join.</p>
          {step === 1 ? (
            <button onClick={() => setStep(2)} className="w-full rounded-[6px] border-2 border-dashed border-[#FFC72C] px-3 py-2 text-[13px] font-semibold text-[#1D1D1B]">
              You, in the Inbox: click to reply
            </button>
          ) : (
            <div>
              <p className="mb-1 text-[12px] font-semibold text-[#6E7072]">Sara from the team</p>
              <p className="w-fit max-w-[85%] rounded-[8px] border-2 border-[#FFC72C] px-3 py-2">Yes, PayPal works on annual plans. Want me to switch yours?</p>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function LeadDemo() {
  const [sent, setSent] = useState(false);
  return (
    <Card>
      {sent ? (
        <p className="flex items-center gap-2 font-semibold"><Check className="h-5 w-5 text-[#0B7A47]" /> Thanks, the team will email you.</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="space-y-2.5"
        >
          <p className="font-bold">Want a reply by email?</p>
          <p className="-mt-1 text-[13px] text-[#6E7072]">Leave your details and the team will get back to you.</p>
          <input aria-label="Name" placeholder="Name" className="h-9 w-full rounded-[5px] border border-black/15 px-3 outline-none focus:border-black" />
          <input aria-label="Email" type="email" placeholder="you@company.com" className="h-9 w-full rounded-[5px] border border-black/15 px-3 outline-none focus:border-black" />
          <button className="h-9 rounded-[5px] bg-[#1D1D1B] px-4 text-[13px] font-bold text-white">Send</button>
        </form>
      )}
    </Card>
  );
}

function InsightsDemo() {
  const rows = [
    { q: "Can I pay with PayPal?", n: 23, ok: 0.1 },
    { q: "Do you have a student discount?", n: 14, ok: 0 },
    { q: "Is there a Windows app?", n: 9, ok: 0.3 },
  ];
  return (
    <Card>
      <p className="mb-3 font-bold">Coverage gaps this week</p>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.q} className="flex items-center gap-3">
            <span className="grid h-7 min-w-7 place-items-center rounded-full bg-[#C8102E]/10 px-2 text-[12px] font-extrabold text-[#C8102E]">{r.n}</span>
            <span className="flex-1 text-[13.5px] font-semibold">{r.q}</span>
            <span className="rounded-[4px] border border-black/15 px-2 py-0.5 text-[12px] font-semibold">Write answer</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex h-16 items-end gap-1" aria-hidden="true">
        {[4, 7, 5, 9, 12, 8, 14, 11, 16, 13, 18, 15, 21, 19].map((h, i) => (
          <span key={i} className="flex-1 rounded-t-[2px] bg-[#1D1D1B]/80" style={{ height: `${(h / 21) * 100}%` }} />
        ))}
      </div>
    </Card>
  );
}

function AnswersDemo() {
  return (
    <Card className="space-y-3">
      <p className="ml-auto w-fit rounded-[8px] bg-[#1D1D1B] px-3 py-2 text-white">how much is the team plan</p>
      <p className="leading-relaxed">The Team plan is $29 per month, billed monthly or yearly. Every plan includes unlimited projects.</p>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-[12px] font-semibold">
        <Check className="h-3.5 w-3.5" /> Answer written by the team
      </span>
      <p className="text-[12px] text-[#6E7072]">Matched “What does the Team plan cost?” (91% similar). No search, no AI cost.</p>
    </Card>
  );
}

function McpDemo() {
  return (
    <Card className="font-mono text-[12.5px] leading-relaxed">
      <p className="mb-2 font-sans text-[13px] font-semibold text-[#6E7072]">claude_desktop_config.json</p>
      <pre className="whitespace-pre-wrap">{`{
  "mcpServers": {
    "my-docs": {
      "type": "http",
      "url": "https://your-app/api/mcp?key=pk_..."
    }
  }
}`}</pre>
      <p className="mt-3 font-sans text-[13px]">Tools: <b>search_knowledge</b>, <b>ask</b>, <b>list_documents</b></p>
    </Card>
  );
}
