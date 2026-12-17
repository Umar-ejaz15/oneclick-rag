import { q } from "@/lib/db";
import { HttpError, preflight, publicHandler, secretProject } from "@/lib/http";
import { createSource, redactConfig, saveUpload } from "@/lib/sources";
import type { SourceRow, SourceType } from "@/lib/types";

export const OPTIONS = preflight;

/** Server-to-server: list sources (secret key) */
export const GET = publicHandler(async (req) => {
  const project = await secretProject(req);
  const rows = await q<SourceRow>("select * from sources where project_id=$1 and conversation_id is null order by created_at desc", [project.id]);
  return Response.json({ sources: rows.map((s) => ({ ...s, config: redactConfig(s.type, s.config) })) });
});

/** Server-to-server: add a file (multipart "file") or a text/website/api/database source (JSON) */
export const POST = publicHandler(async (req) => {
  const project = await secretProject(req);
  if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const file = (await req.formData()).get("file");
    if (!(file && typeof file === "object")) throw new HttpError(400, 'Send the document as multipart field "file"');
    return Response.json({ id: await saveUpload(project, file as File) });
  }
  const body = (await req.json()) as { type: SourceType; name?: string; config: Record<string, unknown>; syncIntervalMinutes?: number };
  return Response.json({ id: await createSource(project, body) });
});

/** Indexing runs after the response; give it time on serverless hosts */
export const maxDuration = 300;
