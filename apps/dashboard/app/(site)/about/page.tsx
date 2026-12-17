import Link from "next/link";

export const metadata = { title: "About" };

const team = ["Umer Ejaz", "Swera Ghaffar", "Fatima Farooq"];

export default function About() {
  return (
    <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 lg:py-16">
      <h1 className="max-w-[20ch] font-display text-[40px] leading-[1.03] sm:text-[56px]">A final year project about finding the right passage</h1>
      <div className="mt-12 grid gap-14 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="prose-doc">
          <p>
            One Click Smart RAG Framework started from a simple frustration: adding an assistant that answers from a site&apos;s own content meant wiring up loaders, chunkers, embeddings, a vector database and a chat interface, separately for every app. And the result often quoted text that looked like the answer without being it.
          </p>
          <p>
            The project has two halves. The first is an importable chat component, so a developer adds one line to an app and styles it as far as they like. The second is the retrieval engine behind it, which treats plain vector search as one option among several and chooses per question, then shows its working: the line it took, the reason, and the highlighted passage.
          </p>
          <h2>What we set out to show</h2>
          <ul>
            <li>That a single component can serve very different apps without forcing a look on them.</li>
            <li>That keeping a document&apos;s structure, and letting the model navigate it, finds answers that similarity search misses.</li>
            <li>That a router can choose a retrieval method per question, and explain the choice.</li>
          </ul>
          <h2>Built with</h2>
          <p>Next.js and React, Postgres with pgvector running embedded through PGlite, a local all-MiniLM-L6-v2 embedding model, and any OpenAI-compatible language model, from Gemini and Groq to Ollama on your own machine.</p>
          <p>
            Read <Link href="/how-it-works">how it works</Link>, the <Link href="/changelog">changelog</Link>, or how data is handled in the <Link href="/privacy">privacy notes</Link>.
          </p>
        </div>
        <aside>
          <p className="mb-3 text-[13px] font-bold text-muted-foreground">Team</p>
          <ul className="border-t-2 border-foreground">
            {team.map((name) => (
              <li key={name} className="flex items-center gap-3 border-b border-border py-3.5">
                <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-full bg-foreground text-[14px] font-extrabold text-background">
                  {name.split(" ").map((p) => p[0]).join("")}
                </span>
                <span className="text-[16px] font-bold">{name}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
