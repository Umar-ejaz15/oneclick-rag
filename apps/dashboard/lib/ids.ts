import crypto from "node:crypto";

export const newId = (prefix: string) => `${prefix}_${crypto.randomBytes(9).toString("base64url").replace(/[-_]/g, "x")}`;
export const publicKey = () => `pk_${crypto.randomBytes(16).toString("hex")}`;
export const secretKey = () => `sk_${crypto.randomBytes(24).toString("hex")}`;
export const sha1 = (s: string) => crypto.createHash("sha1").update(s).digest("hex");
export const estimateTokens = (s: string) => Math.ceil(s.length / 4);
