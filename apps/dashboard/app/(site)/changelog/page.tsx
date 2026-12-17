export const metadata = { title: "Changelog" };

const releases = [
  {
    version: "1.1.0",
    date: "18 December 2026",
    items: [
      "New look across the site, dashboard and widget: signal yellow on sign black, with each retrieval strategy shown as a coloured line.",
      "Public site: departure board demo, docs, how it works, live theme gallery, about, changelog and privacy pages.",
      "New default widget theme, Signal. Seven themes in total.",
      "Fix: forcing tree reasoning without an AI model now explains itself instead of failing.",
    ],
  },
  {
    version: "1.0.0",
    date: "17 December 2026",
    items: [
      "The Smart router with full context, vectorless tree reasoning and hybrid search, plus vector and keyword baselines.",
      "@oneclick-rag/react: floating, inline and full-screen chat with five levels of customization and a headless hook.",
      "Script-tag widget for any website.",
      "Knowledge from files, websites, JSON APIs, PostgreSQL, MySQL and MongoDB, with scheduled sync of changed documents only.",
      "Dashboard: projects, knowledge, playground with strategy comparison, appearance studio, install, conversations and settings.",
    ],
  },
];

export default function Changelog() {
  return (
    <div className="mx-auto max-w-[900px] px-5 py-12 sm:px-8 lg:py-16">
      <h1 className="font-display text-[40px] leading-[1.03] sm:text-[56px]">Changelog</h1>
      <ol className="relative mt-12">
        <span aria-hidden="true" className="absolute bottom-0 left-[11px] top-2 w-[5px] bg-border" />
        {releases.map((r, i) => (
          <li key={r.version} className="relative grid grid-cols-[27px_1fr] gap-5 pb-12">
            <span aria-hidden="true" className={`relative z-10 mt-1 h-[27px] w-[27px] rounded-full border-[5px] border-foreground ${i === 0 ? "bg-signal" : "bg-background"}`} />
            <div>
              <h2 className="text-[24px] font-extrabold">Version {r.version}</h2>
              <p className="text-[14px] text-muted-foreground">{r.date}</p>
              <ul className="mt-4 max-w-[56ch] list-disc space-y-2 pl-5 text-[15.5px] leading-relaxed">
                {r.items.map((it) => <li key={it}>{it}</li>)}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
