import bcrypt from "bcryptjs";
import { createSession } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { handler, HttpError, json } from "@/lib/http";
import { newId } from "@/lib/ids";

export const POST = handler(async (req: Request) => {
  const { name, email, password } = (await req.json()) as { name?: string; email?: string; password?: string };
  const mail = String(email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) throw new HttpError(400, "Enter a valid email address");
  if (String(password ?? "").length < 8) throw new HttpError(400, "Use at least 8 characters for the password");
  if (await one("select id from users where email=$1", [mail])) throw new HttpError(409, "An account with this email already exists. Log in instead.");
  const id = newId("usr");
  await q("insert into users (id, email, name, password_hash) values ($1,$2,$3,$4)", [id, mail, (String(name ?? "").trim() || mail.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())).slice(0, 80), await bcrypt.hash(String(password), 10)]);
  await createSession(id);
  return json({ ok: true });
});
