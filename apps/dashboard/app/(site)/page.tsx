import Link from "next/link";
import { HeroChat } from "@/components/hero-chat";
import { LandingCustomizer } from "@/components/landing-customizer";
import { LandingFeatures } from "@/components/landing-features";
import { LiveBoard } from "@/components/live-board";
import { Code, CopyButton } from "@/components/ui";
import { getUser } from "@/lib/auth";
import { GUIDE_PUBLIC_KEY } from "@/lib/boot";

export const metadata = { title: { absolute: "OneClick RAG: a chat for your site that shows how it found every answer" } };

const STEPS = [
  { n: "1", title: "Type your website", text: "It reads your pages, sitemap and all. Add files, extra info or live data later if you want." },
  { n: "2", title: "Try it", text: "Ask what your customers ask. Every answer shows its sources and how much of it they back up." },
  { n: "3", title: "Add one line", text: "A script tag on any site, or a React component in your app. Changes go live without redeploying." },
];

const FAQ = [
  {
    q: "Can it learn everything from my website?",
    a: "Yes, for most sites that's all you need: type the address and it reads every public page. Use Extra info for things that aren't on your site (internal policies, opening-hour exceptions), files for PDFs and manuals, and Live data for things that change every hour, like stock or prices.",
  },
  {
    q: "Do I have to choose how it searches?",
    a: "No. The Smart router decides for every question. Small knowledge bases are read in full; larger ones are navigated through their table of contents; very large ones fall back to hybrid search. You can see the route it took under each answer.",
  },
  {
    q: "Which AI model does it use?",
    a: "DeepSeek by default, already set up. You can switch to OpenAI, Gemini, Groq, OpenRouter, a local Ollama model or any OpenAI-compatible API in Settings. Without any model it still answers, with quoted sentences and citations.",
  },
  {
    q: "Does it need Python?",
    a: "No. Everything runs in TypeScript on Node.js: parsing, chunking, embeddings (a small model runs in Node), search in Postgres with pgvector, and the router. One Next.js app, deployable to Vercel.",
  },
  {
    q: "What happens when it doesn't know?",
    a: "It says so instead of guessing, offers to connect the visitor with your team, and can ask for an email. The question shows up as a coverage gap so you can add the answer once.",
  },
  {
    q: "Is visitor data private?",
    a: "Conversations stay in your own database. You can remove emails, phone and card numbers before anything is stored, delete old chats automatically, and limit which websites can load the assistant.",
  },
];

export default async function Landing() {
  const user = await getUser();
  const cta = user ? "/dashboard" : "/signup";
  return (
    <>
      <section className="bg-sign text-sign-foreground">
        <div className="mx-auto grid max-w-[1240px] items-center gap-12 px-5 pb-16 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div>
            <h1 className="max-w-[15ch] text-[44px] font-extrabold leading-[1] tracking-[-0.035em] sm:text-[68px]">Every answer shows the route it took.</h1>
            <p className="mt-6 max-w-[48ch] text-[18px] leading-relaxed text-sign-foreground/75">
              Type your website and get a chat assistant that answers from it, with the exact passage behind every answer. When it can&apos;t help, your team takes over.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href={cta} className="inline-flex h-12 items-center rounded-[6px] bg-signal px-6 text-[15.5px] font-bold text-signal-ink hover:brightness-95">
                {user ? "Open your dashboard" : "Create your assistant, free"}
              </Link>
              <div className="flex h-12 items-center gap-3 rounded-[6px] border border-white/20 pl-4 pr-1.5 font-mono text-[14px]">
                <span>npm install @oneclick-rag/react</span>
                <CopyButton text="npm install @oneclick-rag/react" className="text-sign-foreground/80" />
              </div>
            </div>
            <ul className="mt-10 grid max-w-[520px] grid-cols-3 gap-4 border-t border-white/15 pt-6 text-[13.5px] text-sign-foreground/75">
              <li><b className="block text-[22px] font-extrabold text-sign-foreground">1 line</b>to install on any site</li>
              <li><b className="block text-[22px] font-extrabold text-sign-foreground">5 sources</b>website, files, text, API, database</li>
              <li><b className="block text-[22px] font-extrabold text-sign-foreground">40+</b>ways to style the chat</li>
            </ul>
          </div>
          <div>
            <div className="h-[560px] overflow-hidden rounded-[12px] border border-white/10 bg-white shadow-[0_40px_90px_-30px_rgba(0,0,0,.8)]">
              <HeroChat apiKey={GUIDE_PUBLIC_KEY} />
            </div>
            <p className="mt-3 text-center text-[13px] text-sign-foreground/60">A real assistant, answering from this site&apos;s docs. Ask it anything.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-20" aria-labelledby="steps-h">
        <h2 id="steps-h" className="font-display text-[34px] leading-tight sm:text-[42px]">Live in three steps</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="relative rounded-[10px] border border-border bg-card p-6">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-signal text-[16px] font-extrabold text-signal-ink">{s.n}</span>
              <p className="mt-4 text-[18px] font-bold">{s.title}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-border bg-card" aria-labelledby="design-h">
        <div className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-20">
          <div className="mb-8 max-w-[60ch]">
            <h2 id="design-h" className="font-display text-[34px] leading-tight sm:text-[42px]">Make it look like yours</h2>
            <p className="mt-2 text-[16px] text-muted-foreground">
              Change anything below and the chat updates live. It&apos;s the real widget: ask it something. The code on the left is what you&apos;d paste; in the dashboard it&apos;s all point and click.
            </p>
          </div>
          <LandingCustomizer apiKey={GUIDE_PUBLIC_KEY} />
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-20" aria-labelledby="network-h">
        <div className="mb-10 max-w-[60ch]">
          <h2 id="network-h" className="font-display text-[34px] leading-tight sm:text-[42px]">Ask a question. Watch the route.</h2>
          <p className="mt-2 text-[16px] text-muted-foreground">
            The Smart router picks how to find each answer: read everything, follow the table of contents, or search. Click a question to run it live.
          </p>
        </div>
        <LiveBoard apiKey={GUIDE_PUBLIC_KEY} />
      </section>

      <section className="border-t border-border" aria-labelledby="features-h">
        <div className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-20">
          <div className="mb-8 max-w-[60ch]">
            <h2 id="features-h" className="font-display text-[34px] leading-tight sm:text-[42px]">More than a chat box</h2>
            <p className="mt-2 text-[16px] text-muted-foreground">What happens after the answer matters too. Pick one to try it.</p>
          </div>
          <LandingFeatures />
        </div>
      </section>

      <section className="border-t border-border bg-card" aria-labelledby="install-h">
        <div className="mx-auto grid max-w-[1240px] gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-2 [&>*]:min-w-0">
          <div>
            <h2 id="install-h" className="font-display text-[34px] leading-tight">Install once</h2>
            <p className="mt-2 max-w-[52ch] text-[16px] text-muted-foreground">
              Knowledge, look and greeting live in your dashboard, so the code never changes. Developers can still override every part in code, or build their own interface on the headless hook.
            </p>
            <Code className="mt-6" lang="any website" code={`<script src="https://oneclick-rag.vercel.app/widget.js" data-key="pk_..." defer></script>`} />
            <Code
              className="mt-3"
              lang="React / Next.js"
              code={`import { OneClickChat } from "@oneclick-rag/react";

<OneClickChat apiKey="pk_..." />`}
            />
          </div>
          <div>
            <h2 className="font-display text-[34px] leading-tight">What it can read</h2>
            <dl className="mt-6 border-t-2 border-foreground">
              {[
                ["Your website", "The main source for most people. Reads the sitemap, follows links, skips menus and footers, re-reads daily."],
                ["Files", "PDF, Word, Markdown, text, HTML, CSV and JSON. Headings and page numbers are kept."],
                ["Extra info", "Write or paste what isn't on your site: internal policies, opening-hour exceptions, an FAQ."],
                ["Live data", "A JSON API or a database (PostgreSQL, MySQL, MongoDB) for products, prices and stock that change all day."],
              ].map(([k, v]) => (
                <div key={k} className="border-b border-border py-4">
                  <dt className="font-bold">{k}</dt>
                  <dd className="mt-1 max-w-[56ch] text-[15px] text-muted-foreground">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[900px] px-5 py-16 sm:px-8 sm:py-20" aria-labelledby="faq-h">
        <h2 id="faq-h" className="font-display text-[34px] leading-tight sm:text-[42px]">Questions</h2>
        <div className="mt-6 border-t-2 border-foreground">
          {FAQ.map((f) => (
            <details key={f.q} className="group border-b border-border">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[17px] font-bold [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-border text-[18px] leading-none transition group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="-mt-1 max-w-[68ch] pb-5 text-[15.5px] leading-relaxed text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="bg-signal text-signal-ink">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-6 px-5 py-14 sm:px-8">
          <div>
            <p className="text-[30px] font-extrabold leading-tight tracking-tight sm:text-[38px]">Your website already has the answers.</p>
            <p className="mt-1 text-[17px] font-medium opacity-80">Give it a chat that can find them.</p>
          </div>
          <Link href={cta} className="inline-flex h-12 items-center rounded-[6px] bg-signal-ink px-6 text-[15.5px] font-bold text-signal hover:opacity-90">
            {user ? "Open your dashboard" : "Create your assistant"}
          </Link>
        </div>
      </section>
    </>
  );
}
