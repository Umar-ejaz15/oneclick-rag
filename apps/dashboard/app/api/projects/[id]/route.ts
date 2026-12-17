import { q } from "@/lib/db";
import { handler, json, requireProject } from "@/lib/http";
import { getProject, isMasked, publicSettings } from "@/lib/projects";
import { embeddingKey } from "@/lib/rag/embed";
import { reindexProject } from "@/lib/rag/ingest";
import { resolveLlmConfig, type Llm } from "@/lib/rag/llm";
import { fullContextBudget } from "@/lib/rag/retrieve";
import { mergeDeep, type Appearance, type ProjectSettings } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

/** What "automatic" resolves to right now, so the dashboard can say it in words */
function resolved(project: Awaited<ReturnType<typeof requireProject>>["project"]) {
  const cfg = resolveLlmConfig(project.settings.llm);
  return { model: cfg?.model ?? null, modelLabel: cfg?.label ?? null, fullContextBudget: fullContextBudget(project, cfg ? ({ model: cfg.model } as Llm) : null) };
}

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  return json({ project: { ...project, settings: publicSettings(project.settings) }, resolved: resolved(project) });
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  const body = (await req.json()) as { name?: string; settings?: Partial<ProjectSettings>; appearance?: Partial<Appearance> };
  const patch = body.settings ? structuredClone(body.settings) : undefined;
  // Masked keys coming back from the form mean "keep the stored key"
  if (patch?.llm && isMasked(patch.llm.apiKey)) delete (patch.llm as Partial<ProjectSettings["llm"]>).apiKey;
  if (patch?.embeddings && isMasked(patch.embeddings.apiKey)) delete (patch.embeddings as Partial<ProjectSettings["embeddings"]>).apiKey;
  if (patch?.integrations && isMasked(patch.integrations.webhookSecret)) delete (patch.integrations as Partial<ProjectSettings["integrations"]>).webhookSecret;
  const settings = patch ? mergeDeep(project.settings, patch) : project.settings;
  if (patch?.security?.allowedDomains) settings.security.allowedDomains = patch.security.allowedDomains;
  if (patch?.integrations?.events) settings.integrations.events = patch.integrations.events;
  const appearance = body.appearance ? { ...mergeDeep(project.appearance, body.appearance), ...(body.appearance.themeOverrides ? { themeOverrides: body.appearance.themeOverrides } : {}), ...(body.appearance.suggestedQuestions ? { suggestedQuestions: body.appearance.suggestedQuestions } : {}) } : project.appearance;
  const name = body.name?.trim().slice(0, 80) || project.name;
  await q("update projects set name=$2, settings=$3, appearance=$4, updated_at=now() where id=$1", [project.id, name, JSON.stringify(settings), JSON.stringify(appearance)]);
  const reindex = embeddingKey(settings.embeddings) !== embeddingKey(project.settings.embeddings);
  if (reindex) await reindexProject(project.id);
  const fresh = (await getProject(project.id))!;
  return json({ project: { ...fresh, settings: publicSettings(fresh.settings) }, reindexing: reindex });
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  await q("delete from projects where id=$1", [project.id]);
  await q("delete from chunks where project_id=$1", [project.id]);
  return json({ ok: true });
});

/** Indexing runs after the response; give it time on serverless hosts */
export const maxDuration = 300;
