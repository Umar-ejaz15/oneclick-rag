import { one, q } from "@/lib/db";
import { handler, json, requireProject } from "@/lib/http";
import { resolveLlmConfig } from "@/lib/rag/llm";

export const GET = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { project } = await requireProject((await params).id);
  const id = project.id;
  const totals = await one<Record<string, number>>(
    `select (select count(*)::int from conversations where project_id=$1) as conversations,
            (select count(*)::int from messages where project_id=$1 and role='user') as questions,
            (select count(*)::int from messages where project_id=$1 and role='assistant' and answered) as answered,
            (select count(*)::int from messages where project_id=$1 and role='assistant') as answers,
            (select count(*)::int from messages where project_id=$1 and rating=1) as up,
            (select count(*)::int from messages where project_id=$1 and rating=-1) as down,
            (select coalesce(avg(latency_ms),0)::int from messages where project_id=$1 and role='assistant') as latency,
            (select count(*)::int from sources where project_id=$1 and conversation_id is null) as sources,
            (select count(*)::int from sources where project_id=$1 and conversation_id is null and status='ready') as ready_sources,
            (select count(*)::int from sources where project_id=$1 and conversation_id is null and status in ('queued','processing')) as busy_sources,
            (select count(*)::int from documents d join sources s on s.id=d.source_id where d.project_id=$1 and s.conversation_id is null) as documents,
            (select coalesce(sum(token_count),0)::int from sections where project_id=$1 and conversation_id is null) as tokens,
            (select count(*)::int from conversations where project_id=$1 and status='handoff') as waiting,
            (select count(*)::int from leads where project_id=$1) as leads,
            (select count(*)::int from qa_pairs where project_id=$1) as saved_answers,
            (select coalesce(avg(grounding),0)::float from messages where project_id=$1 and grounding is not null) as grounding`,
    [id],
  );
  const daily = await q<{ day: string; questions: number }>(
    `select to_char(d, 'YYYY-MM-DD') as day, coalesce(x.n, 0)::int as questions
       from generate_series(current_date - 13, current_date, interval '1 day') d
       left join (select date_trunc('day', created_at)::date as day, count(*) as n from messages where project_id=$1 and role='user' group by 1) x on x.day = d::date
      order by d`,
    [id],
  );
  const strategies = await q<{ strategy: string; n: number }>(
    "select coalesce(retrieval->>'strategy','none') as strategy, count(*)::int as n from messages where project_id=$1 and role='assistant' group by 1 order by 2 desc",
    [id],
  );
  const unanswered = await q<{ question: string; created_at: string; conversation_id: string }>(
    `select u.content as question, a.created_at, a.conversation_id from messages a
       join lateral (select content from messages u where u.conversation_id=a.conversation_id and u.role='user' and u.created_at <= a.created_at order by u.created_at desc limit 1) u on true
      where a.project_id=$1 and a.role='assistant' and (not a.answered or a.rating=-1) order by a.created_at desc limit 8`,
    [id],
  );
  const installed = await one<{ n: number }>(
    "select count(*)::int as n from conversations where project_id=$1 and origin is not null and origin not like $2",
    [id, `%${new URL(_req.url).host}%`],
  );
  const steps = {
    installed: (installed?.n ?? 0) > 0,
    knowledge: (totals?.ready_sources ?? 0) > 0,
    model: !!resolveLlmConfig(project.settings.llm),
    tried: (totals?.questions ?? 0) > 0,
    styled: project.appearance.theme !== "signal" || Object.keys(project.appearance.themeOverrides ?? {}).length > 0 || project.appearance.botName !== project.name,
  };
  return json({ totals, daily, strategies, unanswered, steps });
});
