import { one, q } from "../db";
import { getLlm, parseJsonLoose } from "../rag/llm";
import type { ProjectRow } from "../types";

/** Writes starter questions from the project's own content: the questions a first-time visitor would ask */
export async function suggestQuestions(project: ProjectRow, n = 4): Promise<string[]> {
  const secs = await q<{ title: string; path: string; summary: string }>(
    `select s.title, s.path, s.summary from sections s join sources src on src.id = s.source_id
      where s.project_id=$1 and src.conversation_id is null and length(s.content) > 60
      order by s.depth, s.position limit 80`,
    [project.id],
  );
  if (!secs.length) return [];
  const llm = await getLlm(project.settings.llm);
  if (llm) {
    const outline = secs.map((s) => `- ${s.path}${s.summary ? `: ${s.summary.slice(0, 120)}` : ""}`).join("\n");
    const raw = await llm
      .complete(
        [
          { role: "system", content: "You write starter questions for a website's help chat. Reply with JSON only." },
          {
            role: "user",
            content: `These are the sections of the site's content:\n${outline.slice(0, 6000)}\n\nWrite ${n} short, different questions (under 60 characters each) that a first-time visitor would really ask and that these sections answer. Use the same language as the content. Reply as {"questions": ["..."]}`,
          },
        ],
        { maxTokens: 300 },
      )
      .catch(() => "");
    const j = parseJsonLoose<{ questions?: string[] }>(raw);
    const qs = (j?.questions ?? []).map((x) => String(x).trim()).filter((x) => x.length > 5 && x.length < 90);
    if (qs.length) return qs.slice(0, n);
  }
  // No model: turn the most prominent section titles into questions
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of secs) {
    const t = s.title.replace(/[#*:]/g, "").trim();
    if (t.length < 3 || t.length > 50 || seen.has(t.toLowerCase()) || /^(introduction|overview|untitled section|home)$/i.test(t)) continue;
    seen.add(t.toLowerCase());
    out.push(/\?$/.test(t) ? t : `Tell me about ${t.charAt(0).toLowerCase()}${t.slice(1)}`);
    if (out.length >= n) break;
  }
  return out;
}

/** Fills empty starter questions once content is ready, so the widget never opens blank */
export async function autoSuggest(projectId: string) {
  const row = await one<{ appearance: { suggestedQuestions?: string[]; autoSuggested?: boolean } }>("select appearance from projects where id=$1", [projectId]);
  if (!row || row.appearance.suggestedQuestions?.length || row.appearance.autoSuggested) return;
  const { getProject } = await import("../projects");
  const project = await getProject(projectId);
  if (!project) return;
  const qs = await suggestQuestions(project, 4).catch(() => []);
  if (!qs.length) return;
  await q("update projects set appearance = appearance || $2::jsonb where id=$1", [projectId, JSON.stringify({ suggestedQuestions: qs, autoSuggested: true })]);
}
