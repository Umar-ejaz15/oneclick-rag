import { Playground } from "@/components/playground";
import { loadProject } from "../_get";

export const metadata = { title: "Playground" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return <Playground projectId={p.id} publicKey={p.public_key} />;
}
