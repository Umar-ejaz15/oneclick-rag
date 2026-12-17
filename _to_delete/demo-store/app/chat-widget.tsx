"use client";

import { OneClickChat } from "@oneclick-rag/react";

/**
 * This is the whole integration: one component.
 * Theme, greeting and starter questions come from the OneClick dashboard.
 */
export function ChatWidget() {
  const apiKey = process.env.NEXT_PUBLIC_ONECLICK_KEY;
  if (!apiKey) return null;
  return (
    <OneClickChat
      apiKey={apiKey}
      baseUrl={process.env.NEXT_PUBLIC_ONECLICK_URL ?? "http://localhost:3000"}
      metadata={{ site: "brewline-demo" }}
    />
  );
}
