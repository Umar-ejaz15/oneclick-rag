import bcrypt from "bcryptjs";
import { createSession } from "@/lib/auth";
import { one } from "@/lib/db";
import { handler, HttpError, json } from "@/lib/http";

export const POST = handler(async (req: Request) => {
  const { email, password } = (await req.json()) as { email?: string; password?: string };
  const user = await one<{ id: string; password_hash: string }>("select id, password_hash from users where email=$1", [String(email ?? "").trim().toLowerCase()]);
  if (!user || user.password_hash === "!" || !(await bcrypt.compare(String(password ?? ""), user.password_hash)))
    throw new HttpError(401, "Email or password is incorrect");
  await createSession(user.id);
  return json({ ok: true });
});
