import type { LlmProvider } from "./types";

export const PROVIDERS: Record<Exclude<LlmProvider, "default" | "none" | "custom">, { label: string; baseUrl: string; model: string; keyUrl: string }> = {
  deepseek: { label: "DeepSeek (low cost, 1M context)", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-flash", keyUrl: "https://platform.deepseek.com/api_keys" },
  gemini: {
    label: "Google Gemini (free tier)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
    model: "gemini-3.6-flash",
    keyUrl: "https://aistudio.google.com/apikey",
  },
  groq: { label: "Groq (free tier, very fast)", baseUrl: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-120b", keyUrl: "https://console.groq.com/keys" },
  openai: { label: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4.1-mini", keyUrl: "https://platform.openai.com/api-keys" },
  openrouter: { label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4.1-mini", keyUrl: "https://openrouter.ai/keys" },
  ollama: { label: "Ollama (runs on your computer)", baseUrl: "http://localhost:11434/v1", model: "llama3.2", keyUrl: "https://ollama.com/download" },
};


/** Context window in tokens for a model name, as far as we know it. Used to size full-context reading automatically */
export function contextWindow(model: string | undefined | null): number {
  const m = (model ?? "").toLowerCase();
  if (/deepseek-(flash|v4)|gemini|gpt-4\.1|gpt-5|claude|llama-4/.test(m)) return 1_000_000;
  if (/deepseek|gpt-4o|o3|o4|gpt-oss|llama-3\.[1-3]|qwen|mistral-large|kimi/.test(m)) return 128_000;
  if (/llama3|mistral|phi|gemma/.test(m)) return 32_000;
  return 32_000;
}
