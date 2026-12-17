import { q } from "@/lib/db";
import { preflight, publicHandler, publicProject } from "@/lib/http";

export const OPTIONS = preflight;

/**
 * llms.txt for your knowledge base (https://llmstxt.org): a plain Markdown index that AI tools can read.
 * ?full=1 includes the text of every section (llms-full.txt), capped at about 400 KB.
 */
export const GET = publicHandler(async (req) => {
  const project = await publicProject(req);
  const full = new URL(req.url).searchParams.get("full") === "1";
  const docs = await q<{ id: string; title: string; url: string | null; source: string }>(
    "select d.id, d.title, d.url, s.name as source from documents d join sources s on s.id=d.source_id where d.project_id=$1 and s.conversation_id is null order by s.name, d.title limit 2000",
    [project.id],
  );
  const lines = [`# ${project.name}`, "", `> ${project.appearance.welcomeMessage.replace(/\n/g, " ")}`, ""];
  if (!full) {
    const bySource = new Map<string, typeof docs>();
    for (const d of docs) bySource.set(d.source, [...(bySource.get(d.source) ?? []), d]);
    for (const [source, list] of bySource) {
      lines.push(`## ${source}`, "");
      for (const d of list) lines.push(d.url && /^https?:/.test(d.url) ? `- [${d.title}](${d.url})` : `- ${d.title}`);
      lines.push("");
    }
  } else {
    let size = 0;
    for (const d of docs) {
      const secs = await q<{ path: string; depth: number; content: string }>("select path, depth, content from sections where document_id=$1 order by position", [d.id]);
      const block = [`## ${d.title}`, d.url ? `Source: ${d.url}` : "", "", ...secs.map((s) => `${"#".repeat(Math.min(6, s.depth + 3))} ${s.path.split(" > ").pop()}\n\n${s.content}`), ""].join("\n");
      size += block.length;
      if (size > 400_000) {
        lines.push("_Truncated: the full text is larger than 400 KB._");
        break;
      }
      lines.push(block);
    }
  }
  return new Response(lines.join("\n"), { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=300" } });
});
