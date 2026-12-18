"use client";

import { OneClickChat, themeNames, type ThemeName } from "@oneclick-rag/react";
import { useEffect, useState } from "react";

/** The full-screen chat page. Same-origin, so it works in any WebView without CORS or domain settings */
export function HostedChat({ apiKey, colorScheme, theme, welcome }: { apiKey: string; colorScheme?: "light" | "dark" | "auto"; theme?: string; welcome?: string }) {
  const [origin, setOrigin] = useState<string | null>(null);
  useEffect(() => {
    setOrigin(window.location.origin);
    document.documentElement.classList.remove("dark");
  }, []);
  if (!origin) return null;
  const preset = theme && (themeNames as readonly string[]).includes(theme) ? (theme as ThemeName) : undefined;
  return (
    <main style={{ position: "fixed", inset: 0 }}>
      <OneClickChat
        apiKey={apiKey}
        baseUrl={origin}
        mode="fullscreen"
        colorScheme={colorScheme}
        theme={preset}
        welcomeMessage={welcome}
        metadata={{ surface: "hosted-page" }}
      />
    </main>
  );
}
