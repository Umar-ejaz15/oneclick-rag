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
  // Data retention: delete conversations older than each project's limit
  const purged = await q<{ id: string }>(
    `delete from conversations c using projects p
      where c.project_id = p.id and coalesce((p.settings->'privacy'->>'retentionDays')::int, 0) > 0
        and c.updated_at < now() - ((p.settings->'privacy'->>'retentionDays') || ' days')::interval
      returning c.id`,
  ).catch(() => []);
  return Response.json({ ok: true, queued: queued.length, purged: purged.length });
}
