import { Evaluate } from "@/components/evaluate";
import { loadProject } from "../_get";

export const metadata = { title: "Evaluate" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return <Evaluate projectId={p.id} publicKey={p.public_key} />;
}
