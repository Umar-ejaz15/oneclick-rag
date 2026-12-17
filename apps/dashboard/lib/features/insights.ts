import { one, q } from "../db";
import { keywords } from "../rag/retrieve";

const stem = (w: string) => w.replace(/(ing|ed|es|s)$/u, "");
const bag = (t: string) => new Set(keywords(t).map(stem).filter((w) => w.length > 2));

function jaccard(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n / (a.size + b.size - n);
}

type Q = { question: string; answered: boolean; grounding: number | null; rating: number; created_at: string; conversation_id: string };

export type Cluster = {
  label: string;
  count: number;
  answeredRate: number;
  grounding: number | null;
  downvotes: number;
  examples: string[];
  lastAsked: string;
  conversationId: string;
};

/** Groups similar questions together. Greedy and fast: good enough for a few thousand questions */
export function cluster(rows: Q[], limit = 10): Cluster[] {
  const groups: { bag: Set<string>; rows: Q[] }[] = [];
  for (const r of rows) {
    const b = bag(r.question);
    if (!b.size) continue;
    let best: (typeof groups)[number] | null = null;
    let bestScore = 0;
    for (const g of groups) {
      const s = jaccard(b, g.bag);
      if (s > bestScore) {
        bestScore = s;
        best = g;
      }
    }
    if (best && bestScore >= 0.45) {
      best.rows.push(r);
      for (const w of b) if (best.bag.size < 12) best.bag.add(w);
    } else groups.push({ bag: b, rows: [r] });
  }
  return groups
    .sort((a, b) => b.rows.length - a.rows.length)
    .slice(0, limit)
    .map((g) => {
      const texts = g.rows.map((r) => r.question.trim());
      // The shortest well-formed question reads best as a label
      const label = [...texts].sort((a, b) => Math.abs(a.length - 60) - Math.abs(b.length - 60))[0];
      const gs = g.rows.map((r) => r.grounding).filter((x): x is number => x !== null);
      const latest = g.rows.reduce((a, b) => (a.created_at > b.created_at ? a : b));
      return {
        label,
        count: g.rows.length,
        answeredRate: g.rows.filter((r) => r.answered).length / g.rows.length,
        grounding: gs.length ? gs.reduce((a, b) => a + b, 0) / gs.length : null,
        downvotes: g.rows.filter((r) => r.rating === -1).length,
        examples: [...new Set(texts)].slice(0, 4),
        lastAsked: latest.created_at,
        conversationId: latest.conversation_id,
      };
    });
}

export async function insights(projectId: string, days: number) {
  const qa = await q<Q>(
    `select u.content as question, a.answered, a.grounding, a.rating, a.created_at, a.conversation_id
       from messages a
       join lateral (select content from messages u where u.conversation_id=a.conversation_id and u.role='user' and u.created_at <= a.created_at order by u.created_at desc limit 1) u on true
      where a.project_id=$1 and a.role='assistant' and a.created_at > now() - ($2 || ' days')::interval
      order by a.created_at desc limit 3000`,
    [projectId, String(days)],
  );

  const period = async (from: number, to: number) =>
    one<Record<string, number>>(
      `select
         (select count(*)::int from conversations where project_id=$1 and created_at > now() - ($2||' days')::interval and created_at <= now() - ($3||' days')::interval) as conversations,
         (select count(*)::int from messages where project_id=$1 and role='user' and created_at > now() - ($2||' days')::interval and created_at <= now() - ($3||' days')::interval) as questions,
         (select count(*)::int from messages where project_id=$1 and role='assistant' and answered and created_at > now() - ($2||' days')::interval and created_at <= now() - ($3||' days')::interval) as answered,
         (select count(*)::int from messages where project_id=$1 and role='assistant' and created_at > now() - ($2||' days')::interval and created_at <= now() - ($3||' days')::interval) as answers,
         (select count(*)::int from messages where project_id=$1 and rating=1 and created_at > now() - ($2||' days')::interval and created_at <= now() - ($3||' days')::interval) as up,
         (select count(*)::int from messages where project_id=$1 and rating=-1 and created_at > now() - ($2||' days')::interval and created_at <= now() - ($3||' days')::interval) as down,
         (select coalesce(avg(grounding),0)::float from messages where project_id=$1 and grounding is not null and created_at > now() - ($2||' days')::interval and created_at <= now() - ($3||' days')::interval) as grounding,
         (select coalesce(avg(latency_ms),0)::int from messages where project_id=$1 and role='assistant' and latency_ms is not null and created_at > now() - ($2||' days')::interval and created_at <= now() - ($3||' days')::interval) as latency,
         (select count(*)::int from leads where project_id=$1 and created_at > now() - ($2||' days')::interval and created_at <= now() - ($3||' days')::interval) as leads,
         (select count(*)::int from conversations where project_id=$1 and handoff_at is not null and handoff_at > now() - ($2||' days')::interval and handoff_at <= now() - ($3||' days')::interval) as handoffs`,
      [projectId, String(from), String(to)],
    );
  const [current, previous] = await Promise.all([period(days, 0), period(days * 2, days)]);

  const daily = await q<{ day: string; questions: number; unanswered: number }>(
    `select to_char(d, 'YYYY-MM-DD') as day, coalesce(x.n, 0)::int as questions, coalesce(y.n, 0)::int as unanswered
       from generate_series(current_date - ($2::int - 1), current_date, interval '1 day') d
       left join (select created_at::date as day, count(*) as n from messages where project_id=$1 and role='user' group by 1) x on x.day = d::date
       left join (select created_at::date as day, count(*) as n from messages where project_id=$1 and role='assistant' and not answered group by 1) y on y.day = d::date
      order by d`,
    [projectId, Math.min(days, 90)],
  );

  const strategies = await q<{ strategy: string; n: number; grounding: number | null; latency: number }>(
    `select coalesce(retrieval->>'strategy','none') as strategy, count(*)::int as n, avg(grounding)::float as grounding, coalesce(avg(latency_ms),0)::int as latency
       from messages where project_id=$1 and role='assistant' and created_at > now() - ($2 || ' days')::interval group by 1 order by 2 desc`,
    [projectId, String(days)],
  );

  const cited = await q<{ title: string; n: number }>(
    `select s->>'title' as title, count(*)::int as n
       from messages m, jsonb_array_elements(m.sources) s
      where m.project_id=$1 and m.role='assistant' and m.created_at > now() - ($2 || ' days')::interval
      group by 1 order by 2 desc limit 10`,
    [projectId, String(days)],
  );
  const neverCited = await q<{ title: string; source: string }>(
    `select d.title, s.name as source from documents d join sources s on s.id=d.source_id
      where d.project_id=$1 and s.conversation_id is null
        and not exists (select 1 from messages m, jsonb_array_elements(m.sources) x where m.project_id=$1 and x->>'title' = d.title)
      order by d.created_at limit 8`,
    [projectId],
  );
  const savedAnswers = await q<{ id: string; question: string; hits: number }>(
    "select id, question, hits from qa_pairs where project_id=$1 and hits > 0 order by hits desc limit 6",
    [projectId],
  );

  const weak = qa.filter((r) => !r.answered || r.rating === -1 || (r.grounding !== null && r.grounding < 0.5));
  return {
    days,
    current,
    previous,
    daily,
    strategies,
    topQuestions: cluster(qa, 10),
    gaps: cluster(weak, 8),
    cited,
    neverCited,
    savedAnswers,
  };
}
