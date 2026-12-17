import { Integrations } from "@/components/integrations";
import { loadProject } from "../_get";

export const metadata = { title: "Integrations" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return <Integrations projectId={p.id} publicKey={p.public_key} />;
}
