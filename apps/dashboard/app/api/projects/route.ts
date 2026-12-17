import { q } from "@/lib/db";
import { handler, HttpError, json, requireUser } from "@/lib/http";
import { createProject } from "@/lib/projects";

export const GET = handler(async () => {
  const user = await requireUser();
  const rows = await q(
    `select p.id, p.name, p.appearance->>'theme' as theme, p.created_at,
            (select count(*)::int from sources s where s.project_id=p.id and s.conversation_id is null) as sources,
            (select count(*)::int from conversations c where c.project_id=p.id) as conversations,
            (select max(updated_at) from conversations c where c.project_id=p.id) as last_chat
       from projects p where p.user_id=$1 order by p.created_at desc`,
    [user.id],
  );
  return json({ projects: rows });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const { name } = (await req.json()) as { name?: string };
  const clean = String(name ?? "").trim().slice(0, 80);
  if (!clean) throw new HttpError(400, "Give the project a name");
  const project = await createProject(user.id, clean);
  return json({ id: project.id });
});
