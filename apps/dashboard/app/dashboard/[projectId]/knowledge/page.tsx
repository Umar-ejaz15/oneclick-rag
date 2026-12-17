import { Knowledge } from "@/components/knowledge";
import { loadProject } from "../_get";

export const metadata = { title: "Knowledge" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return <Knowledge projectId={p.id} />;
}
