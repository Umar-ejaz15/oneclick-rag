import { Install } from "@/components/install";
import { loadProject } from "../_get";

export const metadata = { title: "Install" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return <Install projectId={p.id} />;
}
