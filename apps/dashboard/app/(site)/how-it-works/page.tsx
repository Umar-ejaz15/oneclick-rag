import Link from "next/link";
import { LineBullet, LineSample } from "@/components/line";
import { RouteMap } from "@/components/route-map";
import { LINES } from "@/lib/lines";

export const metadata = { title: "How it works" };

const lines = [
  {
    id: "full-context" as const,
    when: "All of a project's content fits in the model's context window (24,000 tokens by default, adjustable).",
    how: "Nothing is searched. The model is handed every document whole, so nothing can be missed and nothing is cut mid-sentence. This is the strongest answer for small, high-value knowledge such as one policy set or one product's docs.",
  },
  {
    id: "tree" as const,
    when: "The content is too large to read at once, an AI model is connected, and the outline is readable (under 6,000 sections).",
    how: "Vectorless. While indexing, every document becomes a table of contents built from its own headings, PDF pages or web pages. At question time the model reads that outline the way a person reads a contents page, reasons about which sections hold the answer, and only then opens those sections in full. For big collections it picks documents first, then sections inside them. Every answer points to a named section, such as Shipping › Returns.",
  },
  {
    id: "hybrid" as const,
    when: "There is no AI model, the content is enormous or row-shaped (database tables), or tree reasoning was not confident.",
    how: "Follow-up questions are first rewritten to stand alone. Then vector similarity (pgvector) and Postgres full-text search run together and their rankings are merged with reciprocal rank fusion, so a passage that matches the meaning or the exact words both rank well.",
  },
];

export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 lg:py-16">
      <h1 className="max-w-[18ch] font-display text-[40px] leading-[1.03] sm:text-[56px]">Not one retrieval method. A network of them.</h1>
      <p className="mt-5 max-w-[56ch] text-[18px] leading-relaxed text-muted-foreground">
        Classic RAG splits documents into chunks, turns them into vectors, and hands the model whatever looks most similar to the question. Similar is not always relevant, and chunking throws away a document&apos;s structure. OneClick RAG keeps three ways of finding an answer and a router that chooses between them for every question.
      </p>

      <figure className="mt-12 overflow-x-auto rounded-[8px] border border-border bg-card px-4 py-8">
        <RouteMap className="mx-auto block w-full min-w-[720px] max-w-[1050px]" />
        <figcaption className="mt-4 text-center text-[13.5px] text-muted-foreground">Every line ends at the same place: an answer with numbered citations and the highlighted passage behind each one.</figcaption>
      </figure>

      <div className="mt-16 grid gap-14 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <section className="prose-doc">
            <h2>The Smart router</h2>
            <p>The router is the default line. It looks at three things before every answer: how much content the project has, whether an AI model is connected, and how confident tree reasoning was. Then it takes the first rule that fits:</p>
            <ol>
              <li>No model connected: hybrid search.</li>
              <li>Everything fits the model: full context.</li>
              <li>Otherwise: tree reasoning, falling back to hybrid search if the model is not confident or the outline is too large.</li>
            </ol>
            <p>The answer records which line it took and why, so a developer can see it in the playground and in every conversation log.</p>
          </section>

          {lines.map((l) => (
            <section key={l.id} className="mt-12 border-t-2 border-foreground pt-6" aria-labelledby={`h-${l.id}`}>
              <h2 id={`h-${l.id}`} className="flex items-center gap-3 text-[26px] font-extrabold tracking-[-0.02em]">
                <LineBullet id={l.id} size={34} />
                {LINES[l.id].name}
              </h2>
              <p className="mt-4 max-w-[56ch] text-[15px] font-semibold">When: <span className="font-normal">{l.when}</span></p>
              <p className="mt-2 max-w-[56ch] text-[16px] leading-relaxed">{l.how}</p>
            </section>
          ))}

          <section className="prose-doc mt-14">
            <h2>Indexing once, three ways</h2>
            <p>Every document is stored as a section tree for tree reasoning, as overlapping passages with embeddings for vector search, and as a full-text index for keyword search. Switching lines never requires re-indexing, which is what makes a fair side-by-side comparison possible.</p>
            <h2>Measuring it</h2>
            <p>The dashboard playground has a Compare strategies view. One question runs through all six options (the router, the three lines, and plain vector and keyword search as baselines) and each column shows the line taken, time, tokens read, passages found and the written answer. Ratings and unanswered questions in Conversations complete the picture.</p>
            <h2>Background reading</h2>
            <ul>
              <li><a href="https://github.com/VectifyAI/PageIndex">PageIndex</a>: vectorless, reasoning-based retrieval over a document tree.</li>
              <li><a href="https://huggingface.co/papers/2609.03874">STAIR</a>: retrieval that uses a document&apos;s table of contents as its structure.</li>
            </ul>
          </section>
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          <p className="mb-3 text-[13px] font-bold text-muted-foreground">Key</p>
          <ul className="space-y-3 border-t-2 border-foreground pt-4">
            {(["smart", "full-context", "tree", "hybrid", "vector", "keyword"] as const).map((id) => (
              <li key={id} className="grid grid-cols-[24px_1fr] items-start gap-3">
                <LineBullet id={id} size={24} />
                <div>
                  <p className="flex items-center gap-2 text-[14.5px] font-bold">{LINES[id].name}{id !== "smart" && <LineSample id={id} width={32} />}</p>
                  <p className="text-[13px] text-muted-foreground">{LINES[id].blurb}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/#network-h" className="mt-6 inline-block text-[15px] font-bold underline decoration-signal decoration-2">Try it on the departure board</Link>
        </aside>
      </div>
    </div>
  );
}
