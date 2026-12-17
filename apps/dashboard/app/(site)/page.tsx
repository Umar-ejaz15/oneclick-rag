import Link from "next/link";
import { LiveBoard } from "@/components/live-board";
import { Code, CopyButton } from "@/components/ui";
import { getUser } from "@/lib/auth";
import { GUIDE_PUBLIC_KEY } from "@/lib/boot";

export const metadata = { title: { absolute: "OneClick RAG: a chat for your app that shows how it found every answer" } };

const levels = [
  ["Theme", 'theme="midnight"', "Seven ready looks, or the one saved in your dashboard."],
  ["Tokens", 'themeOverrides={{ primary: "#e11d48" }}', "Any colour, radius, font or size. Also CSS variables."],
  ["Classes", 'classNames={{ panel: "shadow-2xl" }}', "Your own classes on every part. Tailwind works."],
  ["Components", "components={{ Header: MyHeader }}", "Swap the header, messages or input for your own."],
  ["Headless", "useOneClickChat({ apiKey })", "State and actions only. Build the whole interface."],
];

export default async function Landing() {
  const user = await getUser();
  return (
    <>
      <section className="bg-sign text-sign-foreground">
        <div className="mx-auto max-w-[1240px] px-5 pb-16 pt-14 sm:px-8 sm:pt-20">
          <h1 className="max-w-[16ch] text-[44px] font-extrabold leading-[1] tracking-[-0.035em] sm:text-[72px]">
            Every answer shows the route it took.
          </h1>
          <p className="mt-6 max-w-[50ch] text-[18px] leading-relaxed text-sign-foreground/75">
            OneClick RAG adds a chat to your React or Next.js app that answers from your own files, website and database. For each question it picks a line: read everything, navigate a document&apos;s contents page, or search. Then it shows the exact passage behind the answer.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <div className="flex h-12 items-center gap-3 rounded-[6px] border border-white/20 pl-4 pr-1.5 font-mono text-[14.5px]">
              <span>npm install @oneclick-rag/react</span>
              <CopyButton text="npm install @oneclick-rag/react" className="text-sign-foreground/80" />
            </div>
            <Link href={user ? "/dashboard" : "/signup"} className="inline-flex h-12 items-center rounded-[6px] bg-signal px-6 text-[15.5px] font-bold text-signal-ink hover:brightness-95">
              {user ? "Open your dashboard" : "Create your assistant"}
            </Link>
            <Link href="/docs" className="inline-flex h-12 items-center px-3 text-[15.5px] font-semibold underline decoration-signal decoration-2 underline-offset-4">
              Read the docs
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-20" aria-labelledby="network-h">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 id="network-h" className="font-display text-[34px] leading-tight sm:text-[42px]">Ask a question. Watch which line it takes.</h2>
            <p className="mt-2 max-w-[52ch] text-[16px] text-muted-foreground">
              These run against the assistant that answers from this site&apos;s own docs. The first and last rows let the Smart router choose; the others ride a fixed line so you can compare.
            </p>
          </div>
        </div>
        <LiveBoard apiKey={GUIDE_PUBLIC_KEY} />
      </section>

      <section className="border-t border-border bg-card" aria-labelledby="install-h">
        <div className="mx-auto grid max-w-[1240px] gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1fr_1.15fr] [&>*]:min-w-0">
          <div>
            <h2 id="install-h" className="font-display text-[34px] leading-tight">Install once</h2>
            <p className="mt-2 max-w-[52ch] text-[16px] text-muted-foreground">
              Knowledge, theme and greeting live in your dashboard, so the component never needs a redeploy when they change. Sites without React use one script tag.
            </p>
            <Code
              className="mt-6"
              lang="app/layout.tsx"
              code={`import { OneClickChat } from "@oneclick-rag/react";

<OneClickChat apiKey="pk_..." baseUrl="https://your-dashboard.com" />`}
            />
            <Code className="mt-3" lang="any website" code={`<script src="https://your-dashboard.com/widget.js" data-key="pk_..." defer></script>`} />
          </div>
          <div>
            <h2 className="font-display text-[34px] leading-tight">Then style it as far as you want</h2>
            <p className="mt-2 max-w-[52ch] text-[16px] text-muted-foreground">Five levels, from one prop to a fully custom interface. Mix them.</p>
            <ol className="mt-6 border-t-2 border-foreground">
              {levels.map(([name, code, text], i) => (
                <li key={name} className="grid grid-cols-[28px_1fr] gap-x-3 border-b border-border py-4">
                  <span className="tabular pt-0.5 text-[14px] font-extrabold">{i + 1}</span>
                  <div>
                    <p className="font-bold">{name}</p>
                    <p className="text-[14px] text-muted-foreground">{text}</p>
                    <code className="mt-1.5 inline-block break-all font-mono text-[13px]">{code}</code>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-[15px]">
              <Link href="/themes" className="font-bold underline decoration-signal decoration-2">See all seven themes live</Link>
              <span className="text-muted-foreground"> or </span>
              <Link href="/docs/customizing" className="font-bold underline decoration-signal decoration-2">read the customizing guide</Link>
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-20" aria-labelledby="sources-h">
        <h2 id="sources-h" className="font-display text-[34px] leading-tight">What it can read, and how it stays current</h2>
        <dl className="mt-8 grid gap-x-12 border-t-2 border-foreground md:grid-cols-2">
          {[
            ["Files", "PDF, Word, Markdown, text, HTML, CSV and JSON. PDFs keep their pages; Word and Markdown keep their headings."],
            ["Websites", "Crawls your own domain, reads sitemap.xml, skips menus and footers, and re-crawls on a schedule."],
            ["JSON APIs", "Any endpoint that returns a list. Every record becomes a document, with a link back to its page."],
            ["Databases", "PostgreSQL, MySQL and MongoDB. Password, token and card columns are always left out."],
            ["Auto sync", "Every 15 minutes to daily. Only changed pages or rows are re-indexed; deleted ones are removed."],
            ["Sync on save", "Your backend calls POST /api/v1/sync the moment data changes."],
          ].map(([k, v]) => (
            <div key={k} className="border-b border-border py-5">
              <dt className="font-bold">{k}</dt>
              <dd className="mt-1 max-w-[56ch] text-[15px] text-muted-foreground">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-[15px]">
          <Link href="/how-it-works" className="font-bold underline decoration-signal decoration-2">How the router picks a line</Link>
        </p>
      </section>
    </>
  );
}
