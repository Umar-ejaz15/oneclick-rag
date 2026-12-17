import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getProjectForUser } from "@/lib/projects";

export async function loadProject(params: Promise<{ projectId: string }>) {
  const user = await getUser();
  if (!user) redirect("/login");
  const project = await getProjectForUser((await params).projectId, user.id);
  if (!project) notFound();
  return project;
}
