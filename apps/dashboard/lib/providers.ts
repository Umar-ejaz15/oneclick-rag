import type { LlmProvider } from "./types";

export const PROVIDERS: Record<Exclude<LlmProvider, "default" | "none" | "custom">, { label: string; baseUrl: string; model: string; keyUrl: string }> = {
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

