import { Overview } from "@/components/overview";
import { loadProject } from "./_get";

export const metadata = { title: "Overview" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return <Overview projectId={p.id} name={p.name} />;
}
