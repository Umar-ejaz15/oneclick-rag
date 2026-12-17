import { one, q } from "./db";
import { newId, publicKey, secretKey } from "./ids";
import { embeddingKey } from "./rag/embed";
import { defaultAppearance, defaultSettings, mergeDeep, type Appearance, type ProjectRow, type ProjectSettings } from "./types";

function hydrate(row: ProjectRow | null): ProjectRow | null {
  if (!row) return null;
  return {
    ...row,
    settings: mergeDeep(defaultSettings(), row.settings),
    appearance: mergeDeep(defaultAppearance(row.name), row.appearance),
  };
}

export async function getProject(id: string) {
  return hydrate(await one<ProjectRow>("select * from projects where id=$1", [id]));
}

export async function getProjectForUser(id: string, userId: string) {
  return hydrate(await one<ProjectRow>("select * from projects where id=$1 and user_id=$2", [id, userId]));
}

export async function getProjectByPublicKey(key: string) {
  return hydrate(await one<ProjectRow>("select * from projects where public_key=$1", [key]));
}

export async function getProjectBySecretKey(key: string) {
  return hydrate(await one<ProjectRow>("select * from projects where secret_key=$1", [key]));
}

export async function createProject(
  userId: string,
  name: string,
  opts: { id?: string; publicKey?: string; appearance?: Partial<Appearance>; settings?: Partial<ProjectSettings> } = {},
) {
  const settings = mergeDeep(defaultSettings(), opts.settings ?? {});
  const appearance = mergeDeep(defaultAppearance(name), opts.appearance ?? {});
  const id = opts.id ?? newId("prj");
  await q(
    "insert into projects (id, user_id, name, public_key, secret_key, settings, appearance, embedding_key) values ($1,$2,$3,$4,$5,$6,$7,$8)",
    [id, userId, name, opts.publicKey ?? publicKey(), secretKey(), JSON.stringify(settings), JSON.stringify(appearance), embeddingKey(settings.embeddings)],
  );
  return (await getProject(id))!;
}

/** Settings as the dashboard sees them: API keys masked */
export function publicSettings(s: ProjectSettings): ProjectSettings {
  const mask = (k: string) => (k ? `${k.slice(0, 4)}••••${k.slice(-4)}` : "");
  return {
    ...s,
    llm: { ...s.llm, apiKey: mask(s.llm.apiKey) },
    embeddings: { ...s.embeddings, apiKey: mask(s.embeddings.apiKey) },
    integrations: { ...s.integrations, webhookSecret: mask(s.integrations.webhookSecret) },
  };
}

export const isMasked = (k: unknown) => typeof k === "string" && k.includes("••••");
