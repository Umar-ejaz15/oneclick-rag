import { Insights } from "@/components/insights";
import { loadProject } from "../_get";

export const metadata = { title: "Insights" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return <Insights projectId={p.id} publicKey={p.public_key} />;
}
