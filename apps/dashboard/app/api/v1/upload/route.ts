import { one } from "@/lib/db";
import { clientIp, HttpError, preflight, publicHandler, publicProject, rateLimit } from "@/lib/http";
import { ensureConversation } from "@/lib/rag/chat";
import { saveUpload } from "@/lib/sources";

export const OPTIONS = preflight;

/** A visitor attaches a document in the chat. It is searchable only inside their conversation */
export const POST = publicHandler(async (req) => {
  const project = await publicProject(req);
  if (!project.settings.security.allowVisitorUploads) throw new HttpError(403, "File uploads are turned off for this assistant");
  rateLimit(`upload:${project.id}:${clientIp(req)}`, 10);
  const form = await req.formData();
  const file = form.get("file");
  const conversationId = String(form.get("conversationId") ?? "");
  if (!(file && typeof file === "object" && "arrayBuffer" in file)) throw new HttpError(400, "No file received");
  await ensureConversation(project, { conversationId, origin: req.headers.get("origin"), title: `Uploaded ${(file as File).name}` });
  const id = await saveUpload(project, file as File, { conversationId, wait: true });
  const src = await one<{ status: string; error: string | null; chunk_count: number }>("select status, error, chunk_count from sources where id=$1", [id]);
  if (src?.status !== "ready") throw new HttpError(422, src?.error || "The file couldn't be read");
  return Response.json({ name: (file as File).name, chunks: src.chunk_count });
});

/** Indexing runs after the response; give it time on serverless hosts */
export const maxDuration = 300;
