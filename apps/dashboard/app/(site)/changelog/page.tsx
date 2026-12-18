export const metadata = { title: "Changelog" };

const releases = [
  {
<<<<<<< HEAD
=======
    version: "1.5.0",
    date: "18 December 2026",
    items: [
      "Runs everywhere: a hosted full-screen chat page at /chat/pk_… for links, QR codes, iframes and WebViews (Android, iOS, Flutter, Electron, Tauri, browser extensions).",
      "@oneclick-rag/react-native: a native chat component for React Native and Expo on Android and iOS, with streaming replies, sources, grounding, hand-off and leads.",
      "@oneclick-rag/react/core: the API client and headless hook with no DOM or CSS, for any JavaScript runtime. Pluggable storage (AsyncStorage) and an XMLHttpRequest transport for runtimes without streaming fetch.",
      "New Install tabs for mobile apps, desktop apps and links or iframes, with code already filled in with your key.",
      "Setting: Allow mobile and desktop apps, for apps that send no web address (Electron, Capacitor, Tauri, extensions).",
    ],
  },
  {
>>>>>>> 3919b76004f70cd3f85b6e4bd58a04f40b8de849
    version: "1.4.0",
    date: "18 December 2026",
    items: [
      "One way to answer: the Smart router decides for every question. The strategy picker and compare view are gone from the Playground and Settings.",
      "24 new chat options: text size, spacing, header and answer styles, chip or list starter questions, three message-box styles, six chat-button icons, button size and position, opening animations, a teaser bubble, auto-open, timestamps, and switches for every detail under answers.",
      "Appearance is organised in five tabs (Style, Layout, Words, Chat button, Details), with a live preview of the real floating widget.",
      "New landing page: a live chat in the hero, a customizer that styles a real widget and writes the code, an interactive feature tour and answers to common questions.",
      "Knowledge opens on Website and explains each source. Text is now Extra info.",
      "JSON APIs: every page is read automatically (next links, page numbers or offsets), nested fields become readable lines, and record links are picked up.",
      "Websites behind sign-in middleware (like Clerk) no longer fail with “fetch failed”; errors now say what went wrong.",
      "DeepSeek is the default AI model; full-context reading is sized from the model's context window.",
    ],
  },
  {
    version: "1.3.0",
    date: "18 December 2026",
    items: [
      "Inbox: visitors can ask for a person; you reply from the dashboard and the assistant pauses for that conversation. Filters for unanswered, thumbs down, leads and resolved.",
      "Lead capture inside the chat: before the first question, after a few answers, or only when the assistant can't help. Leads page with CSV export.",
      "Saved answers: your own wording, matched before any search. Write one from a coverage gap or with “Improve this answer” on any reply.",
      "Grounding score on every answer: the share of the answer backed by the sources it cites, shown to visitors and tracked over time.",
      "Insights: grouped top questions, coverage gaps, lines taken, most and never cited content, with period-over-period changes.",
      "Evaluate: test sets run through every retrieval line, scored on expected terms, the right document, grounding and speed. Test questions can be written from your own content.",
      "Integrations: an MCP server for Claude and Cursor, llms.txt and llms-full.txt, and signed webhooks for leads, handoffs, unanswered questions and negative feedback.",
      "Privacy: optional removal of emails, phone, card and ID numbers, and automatic deletion of old conversations.",
      "Conversation export as CSV or JSON. The demo store was removed: the repository now holds only the product.",
    ],
  },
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
