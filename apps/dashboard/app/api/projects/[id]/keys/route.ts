import { q } from "@/lib/db";
import { handler, json, requireProject } from "@/lib/http";
import { publicKey, secretKey } from "@/lib/ids";

export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { project } = await requireProject((await params).id);
  const { type } = (await req.json()) as { type: "public" | "secret" };
  if (type === "public") await q("update projects set public_key=$2 where id=$1", [project.id, publicKey()]);
  else await q("update projects set secret_key=$2 where id=$1", [project.id, secretKey()]);
  return json({ ok: true });
});
