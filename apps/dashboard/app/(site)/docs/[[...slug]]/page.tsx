import { Markdown } from "@oneclick-rag/react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cn } from "@/lib/cn";
import { DOCS, docBySlug } from "@/lib/docs";

type P = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: P) {
  const doc = docBySlug((await params).slug?.join("/") ?? "");
  return { title: doc ? `${doc.title}, docs` : "Docs" };
}

export default async function DocPage({ params }: P) {
  const slug = (await params).slug?.join("/") ?? "";
  const doc = docBySlug(slug);
  if (!doc) notFound();
  const i = DOCS.indexOf(doc);
  const next = DOCS[i + 1];
  return (
    <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[230px_minmax(0,1fr)] lg:py-16">
      <nav aria-label="Docs" className="lg:sticky lg:top-8 lg:self-start">
        <p className="mb-3 text-[13px] font-bold text-muted-foreground">Docs</p>
        <ol className="relative">
          <span aria-hidden="true" className="absolute bottom-3 left-[9px] top-3 w-[5px] bg-border" />
          {DOCS.map((d) => {
            const active = d.slug === slug;
            return (
              <li key={d.slug} className="relative">
                <Link href={`/docs${d.slug ? `/${d.slug}` : ""}`} aria-current={active ? "page" : undefined} className="flex items-center gap-3 py-1.5 text-[15px] font-semibold">
                  <span aria-hidden="true" className={cn("relative z-10 grid h-[23px] w-[23px] shrink-0 place-items-center rounded-full border-[4px]", active ? "border-foreground bg-signal" : "border-border bg-background")} />
                  <span className={cn(active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>{d.title}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>
      <article>
        <h1 className="font-display text-[40px] leading-[1.05] sm:text-[52px]">{doc.title}</h1>
        <p className="mt-3 max-w-[52ch] text-[18px] text-muted-foreground">{doc.summary}</p>
        <div className="prose-doc mt-4">
          <Markdown text={doc.body} maxCite={0} />
        </div>
        {next && (
          <Link href={`/docs/${next.slug}`} className="mt-12 flex max-w-[70ch] items-center justify-between gap-4 border-t-2 border-foreground pt-4">
            <span>
              <span className="block text-[13px] font-bold text-muted-foreground">Next</span>
              <span className="text-[20px] font-extrabold">{next.title}</span>
            </span>
            <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-full bg-signal text-signal-ink">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </span>
          </Link>
        )}
      </article>
    </div>
  );
}
