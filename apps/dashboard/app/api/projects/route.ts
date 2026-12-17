import { q } from "@/lib/db";
import { handler, HttpError, json, requireUser } from "@/lib/http";
import { createProject } from "@/lib/projects";
import { createSource } from "@/lib/sources";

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
  const body = (await req.json()) as { name?: string; website?: string };
  // One box: a website address or a name. A website becomes the first knowledge source
  let website = String(body.website ?? "").trim();
  let name = String(body.name ?? "").trim();
  if (!website && /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(name) && !/\s/.test(name)) {
    website = name;
    name = "";
  }
  if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
  let host = "";
  if (website) {
    try {
      host = new URL(website).hostname.replace(/^www\./, "");
    } catch {
      throw new HttpError(400, "That website address doesn't look right");
    }
  }
  const clean = (name || (host ? host.split(".")[0].replace(/^./, (c) => c.toUpperCase()) : "")).slice(0, 80);
  if (!clean) throw new HttpError(400, "Type your website address or a name for the assistant");
  const project = await createProject(user.id, clean);
  if (website) await createSource(project, { type: "website", config: { url: website } });
  return json({ id: project.id, website: website || null });
});
