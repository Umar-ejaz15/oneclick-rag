"use client";

import { OneClickChat } from "@oneclick-rag/react";
import { useEffect, useState } from "react";

export function HeroChat({ apiKey }: { apiKey: string }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  if (!origin) return null;
  return <OneClickChat apiKey={apiKey} baseUrl={origin} mode="inline" persist={false} themeOverrides={{ shadow: "none", border: "transparent" }} style={{ height: "100%" }} />;
}
