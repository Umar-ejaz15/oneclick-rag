import { PROVIDERS } from "../providers";
import type { ProjectSettings } from "../types";

export { PROVIDERS };

export type ChatMsg = { role: "system" | "user" | "assistant"; content: string };
export type Llm = {
  label: string;
  model: string;
  stream(messages: ChatMsg[], signal?: AbortSignal): AsyncGenerator<string>;
  complete(messages: ChatMsg[], opts?: { json?: boolean; maxTokens?: number }): Promise<string>;
};

export function resolveLlmConfig(s: ProjectSettings["llm"]) {
  if (s.provider === "none") return null;
  if (s.provider === "default") {
    const baseUrl = process.env.LLM_BASE_URL;
    const model = process.env.LLM_MODEL;
    if (!baseUrl || !model) return null;
    return { baseUrl, model, apiKey: process.env.LLM_API_KEY || "none", temperature: s.temperature, label: `${model} (server default)` };
  }
  const preset = s.provider !== "custom" ? PROVIDERS[s.provider] : undefined;
  const baseUrl = s.baseUrl || preset?.baseUrl;
  const model = s.model || preset?.model;
  if (!baseUrl || !model) return null;
  if (!s.apiKey && s.provider !== "ollama" && s.provider !== "custom") return null;
  return { baseUrl, model, apiKey: s.apiKey || "none", temperature: s.temperature, label: model };
}

export async function getLlm(s: ProjectSettings["llm"]): Promise<Llm | null> {
  const cfg = resolveLlmConfig(s);
  if (!cfg) return null;
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI({ apiKey: cfg.apiKey, baseURL: cfg.baseUrl, maxRetries: 1, timeout: 90_000 });
  return {
    label: cfg.label,
    model: cfg.model,
    async *stream(messages, signal) {
      const res = await client.chat.completions.create(
        { model: cfg.model, messages, stream: true, temperature: cfg.temperature },
        { signal },
      );
      for await (const part of res) {
        const t = part.choices?.[0]?.delta?.content;
        if (t) yield t;
      }
    },
    async complete(messages, opts = {}) {
      const res = await client.chat.completions.create({
        model: cfg.model,
        messages,
        temperature: 0,
        max_tokens: opts.maxTokens ?? 800,
        ...(opts.json ? { response_format: { type: "json_object" as const } } : {}),
      });
      return res.choices?.[0]?.message?.content ?? "";
    },
  };
}

/** Pull the first JSON object out of a model reply, tolerating code fences and chatter */
export function parseJsonLoose<T>(text: string): T | null {
  const cleaned = text.replace(/```(?:json)?/g, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
