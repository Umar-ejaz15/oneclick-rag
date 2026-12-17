import { q } from "@/lib/db";
import { preflight, publicHandler, secretProject } from "@/lib/http";
import { enqueue } from "@/lib/rag/ingest";

export const OPTIONS = preflight;

/**
 * Call this from your backend right after your data changes:
 *   POST /api/v1/sync  { "sourceId": "src_..." }   (or no body to re-sync every website, API and database source)
 */
export const POST = publicHandler(async (req) => {
  const project = await secretProject(req);
  const body = (await req.json().catch(() => ({}))) as { sourceId?: string };
  const rows = await q<{ id: string }>(
    body.sourceId
      ? "select id from sources where project_id=$1 and id=$2"
      : "select id from sources where project_id=$1 and conversation_id is null and type in ('website','api','postgres','mysql','mongodb')",
    body.sourceId ? [project.id, body.sourceId] : [project.id],
  );
  for (const r of rows) await enqueue(r.id);
  return Response.json({ queued: rows.map((r) => r.id) });
});

/** Indexing runs after the response; give it time on serverless hosts */
export const maxDuration = 300;
