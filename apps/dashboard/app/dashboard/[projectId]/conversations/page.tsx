import { Suspense } from "react";
import { Conversations } from "@/components/conversations";
import { loadProject } from "../_get";

export const metadata = { title: "Conversations" };

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const p = await loadProject(params);
  return (
    <Suspense>
      <Conversations projectId={p.id} />
    </Suspense>
  );
}
