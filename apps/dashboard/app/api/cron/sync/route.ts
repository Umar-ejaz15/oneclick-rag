import { q } from "@/lib/db";
import { enqueue, runDueSyncs } from "@/lib/rag/ingest";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Auto re-sync for hosts without a long-running process (Vercel Cron calls this).
 * Vercel sends "Authorization: Bearer $CRON_SECRET" when CRON_SECRET is set.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Unauthorized" }, { status: 401 });
  await runDueSyncs();
  const queued = await q<{ id: string }>("select id from sources where status = 'queued'");
  for (const s of queued) await enqueue(s.id);
  return Response.json({ ok: true, queued: queued.length });
}
