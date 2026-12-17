import { Leads } from "@/components/leads";
import { loadProject } from "../_get";

export const metadata = { title: "Leads" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return <Leads projectId={p.id} publicKey={p.public_key} />;
}
