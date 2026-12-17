import { q } from "@/lib/db";
import { handler, HttpError, json, requireProject } from "@/lib/http";
import { createSource, redactConfig, saveUpload } from "@/lib/sources";
import type { SourceRow, SourceType } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  const rows = await q<SourceRow>("select * from sources where project_id=$1 and conversation_id is null order by created_at desc", [project.id]);
  return json({ sources: rows.map((s) => ({ ...s, config: redactConfig(s.type, s.config) })) });
});

export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { project } = await requireProject((await params).id);
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("multipart/form-data")) {
    const form = await req.formData();
    const files = form.getAll("files").filter((f): f is File => typeof f === "object" && "arrayBuffer" in f);
    if (!files.length) throw new HttpError(400, "Choose at least one file");
    const ids: string[] = [];
    const errors: string[] = [];
    for (const f of files) {
      try {
        ids.push(await saveUpload(project, f));
      } catch (e) {
        errors.push((e as Error).message);
      }
    }
    return json({ ids, errors });
  }
  const body = (await req.json()) as { type: SourceType | "database"; name?: string; config: Record<string, unknown>; syncIntervalMinutes?: number };
  const id = await createSource(project, body);
  return json({ id });
});

/** Indexing runs after the response; give it time on serverless hosts */
export const maxDuration = 300;
