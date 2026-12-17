import { Settings } from "@/components/settings";
import { loadProject } from "../_get";

export const metadata = { title: "Settings" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return <Settings projectId={p.id} />;
}
