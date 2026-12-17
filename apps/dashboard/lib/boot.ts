import { one, q } from "./db";
import { newId } from "./ids";
import { createProject } from "./projects";
import { GUIDE_DOCS } from "./guide-docs";
import { enqueue, resumePending, runDueSyncs } from "./rag/ingest";

const g = globalThis as unknown as { __ocrBooted?: boolean };

export const GUIDE_PROJECT_ID = "prj_guide";
export { GUIDE_PUBLIC_KEY } from "./guide-key";
import { GUIDE_PUBLIC_KEY } from "./guide-key";

/** Runs once when the server starts */
export async function boot() {
  if (g.__ocrBooted) return;
  g.__ocrBooted = true;
  try {
    await seedGuide();
    await resumePending();
    // Long-running servers check for due syncs every minute; on Vercel a cron job calls /api/cron/sync instead
    if (!process.env.VERCEL) setInterval(() => void runDueSyncs().catch((e) => console.error("[oneclick-rag] sync check failed", e)), 60_000).unref?.();
    console.log("[oneclick-rag] ready");
  } catch (e) {
    console.error("[oneclick-rag] startup failed", e);
    g.__ocrBooted = false;
  }
}

/** The landing page demo chats with a project built from this framework's own guide */
async function seedGuide() {
  if (await one("select id from projects where id=$1", [GUIDE_PROJECT_ID])) return;
  await q("insert into users (id, email, name, password_hash) values ('usr_system','system@oneclick.local','OneClick','!') on conflict do nothing");
  await createProject("usr_system", "OneClick RAG", {
    settings: { embeddings: { provider: "lite", baseUrl: "", apiKey: "", model: "" } },
    id: GUIDE_PROJECT_ID,
    publicKey: GUIDE_PUBLIC_KEY,
    appearance: {
      botName: "OneClick guide",
      welcomeTitle: "Ask about OneClick RAG",
      welcomeMessage: "I answer from the framework's own guide. Ask how it works, how to install it, or how the retrieval strategies differ.",
      suggestedQuestions: ["How do I add the chat to my Next.js app?", "What is vectorless tree reasoning?", "Can I use my own theme?"],
      showBranding: false,
    },
  });
  for (const d of GUIDE_DOCS) {
    const id = newId("src");
    await q("insert into sources (id, project_id, type, name, config) values ($1,$2,'text',$3,$4)", [id, GUIDE_PROJECT_ID, d.title, JSON.stringify({ text: d.text })]);
    await enqueue(id);
  }
}
