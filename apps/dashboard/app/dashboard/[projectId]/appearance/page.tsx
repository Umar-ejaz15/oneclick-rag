import { AppearanceStudio } from "@/components/appearance";
import { loadProject } from "../_get";

export const metadata = { title: "Appearance" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return <AppearanceStudio projectId={p.id} publicKey={p.public_key} />;
}
