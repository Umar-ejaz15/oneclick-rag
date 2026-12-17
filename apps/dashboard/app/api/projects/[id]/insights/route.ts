import { insights } from "@/lib/features/insights";
import { handler, json, requireProject } from "@/lib/http";

export const GET = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { project } = await requireProject((await params).id);
  const days = Math.min(365, Math.max(1, Number(new URL(req.url).searchParams.get("days") || 30)));
  return json(await insights(project.id, days));
});
