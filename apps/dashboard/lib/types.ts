import type { ThemeName, ThemeTokens } from "@oneclick-rag/react";

export type Strategy = "smart" | "full-context" | "tree" | "hybrid" | "vector" | "keyword";

export type LlmProvider = "default" | "openai" | "gemini" | "groq" | "openrouter" | "ollama" | "custom" | "none";
export type EmbeddingProvider = "local" | "openai-compatible" | "lite";

export type ProjectSettings = {
  llm: { provider: LlmProvider; baseUrl: string; apiKey: string; model: string; temperature: number };
  embeddings: { provider: EmbeddingProvider; baseUrl: string; apiKey: string; model: string };
  retrieval: {
    strategy: Strategy;
    topK: number;
    /** Use full context when all content is below this many tokens */
    fullContextBudget: number;
    /** Rewrite follow-up questions into standalone ones before searching */
    queryRewrite: boolean;
    /** Ask the AI to summarise each document section while indexing (better tree reasoning, slower) */
    aiSummaries: boolean;
  };
  prompt: { instructions: string; strict: boolean; fallback: string };
  security: { allowedDomains: string[]; allowVisitorUploads: boolean; rateLimitPerMinute: number };
};

export type Appearance = {
  theme: ThemeName;
  themeOverrides: Partial<ThemeTokens>;
  colorScheme: "light" | "dark" | "auto";
  botName: string;
  avatarUrl: string;
  welcomeTitle: string;
  welcomeMessage: string;
  suggestedQuestions: string[];
  placeholder: string;
  position: "bottom-right" | "bottom-left";
  launcherLabel: string;
  showSources: boolean;
  showBranding: boolean;
};

export const defaultSettings = (): ProjectSettings => ({
  llm: { provider: "default", baseUrl: "", apiKey: "", model: "", temperature: 0.2 },
  embeddings: {
    // With a hosted database (Neon, Vercel) default to Lite: the local model is too big for serverless functions
    provider: (process.env.DEFAULT_EMBEDDINGS as EmbeddingProvider | undefined) ?? (process.env.DATABASE_URL ? "lite" : "local"),
    baseUrl: "",
    apiKey: "",
    model: "",
  },
  retrieval: { strategy: "smart", topK: 6, fullContextBudget: 24000, queryRewrite: true, aiSummaries: false },
  prompt: {
    instructions: "You are a friendly, concise assistant for this website. Answer in the same language the user writes in.",
    strict: true,
    fallback: "I couldn't find that in the information I have. Could you rephrase, or ask about something else?",
  },
  security: { allowedDomains: [], allowVisitorUploads: false, rateLimitPerMinute: 30 },
});

export const defaultAppearance = (name = "Assistant"): Appearance => ({
  theme: "signal",
  themeOverrides: {},
  colorScheme: "light",
  botName: name,
  avatarUrl: "",
  welcomeTitle: "Hi there",
  welcomeMessage: "Ask me anything. I answer from this site's own content and show where each answer came from.",
  suggestedQuestions: [],
  placeholder: "Ask a question…",
  position: "bottom-right",
  launcherLabel: "",
  showSources: true,
  showBranding: true,
});

export function mergeDeep<T>(base: T, patch: unknown): T {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
    const b = out[k];
    if (v && typeof v === "object" && !Array.isArray(v) && b && typeof b === "object" && !Array.isArray(b)) out[k] = mergeDeep(b, v);
    else if (v !== undefined) out[k] = v;
  }
  return out as T;
}

export type ProjectRow = {
  id: string;
  user_id: string;
  name: string;
  public_key: string;
  secret_key: string;
  settings: ProjectSettings;
  appearance: Appearance;
  created_at: string;
};

export type SourceType = "file" | "text" | "website" | "api" | "postgres" | "mysql" | "mongodb";

export type SourceRow = {
  id: string;
  project_id: string;
  conversation_id: string | null;
  type: SourceType;
  name: string;
  config: Record<string, unknown>;
  file_b64?: string | null;
  status: "queued" | "processing" | "ready" | "error";
  error: string | null;
  progress: string | null;
  doc_count: number;
  section_count: number;
  chunk_count: number;
  token_count: number;
  sync_interval_minutes: number;
  last_synced_at: string | null;
  next_sync_at: string | null;
  created_at: string;
};

/** A piece of context handed to the model, from any strategy */
export type Context = {
  id: string;
  documentId: string;
  title: string;
  section: string | null;
  url: string | null;
  text: string;
  score: number;
  sourceType: string;
};
