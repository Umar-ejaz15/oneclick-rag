import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { DATA_DIR, derivedSecret, one } from "./db";

export const SESSION_COOKIE = "ocr_session";

function secret() {
  let s = process.env.AUTH_SECRET || (process.env.VERCEL ? derivedSecret() : null) || undefined;
  if (!s) {
    const file = path.join(DATA_DIR, ".secret");
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(file)) s = fs.readFileSync(file, "utf8").trim();
    else {
      s = crypto.randomBytes(32).toString("hex");
      fs.writeFileSync(file, s);
    }
  }
  return new TextEncoder().encode(s);
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("30d").sign(secret());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30, secure: process.env.COOKIE_SECURE === "1" });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export type User = { id: string; email: string; name: string };

export async function getUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return await one<User>("select id, email, name from users where id=$1", [payload.sub]);
  } catch {
    return null;
  }
}
