import { q } from "@/lib/db";
import { handler, json, requireProject } from "@/lib/http";

/** The table-of-contents index of a source, as the tree reasoning strategy sees it */
export const GET = handler(async (_req: Request, { params }: { params: Promise<{ id: string; sourceId: string }> }) => {
  const { id, sourceId } = await params;
  const { project } = await requireProject(id);
  const docs = await q<{ id: string; title: string; url: string | null; token_count: number }>(
    "select id, title, url, token_count from documents where source_id=$1 and project_id=$2 order by title limit 200",
    [sourceId, project.id],
  );
  const sections = await q<{ id: string; document_id: string; title: string; summary: string; depth: number; token_count: number }>(
    "select id, document_id, title, summary, depth, token_count from sections where source_id=$1 and project_id=$2 and document_id = any($3::text[]) order by document_id, position limit 2000",
    [sourceId, project.id, docs.map((d) => d.id)],
  );
  return json({
    documents: docs.map((d) => ({ ...d, sections: sections.filter((s) => s.document_id === d.id) })),
  });
});
