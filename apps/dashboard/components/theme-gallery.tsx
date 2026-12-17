"use client";

import { OneClickChat, themes, type ThemeName } from "@oneclick-rag/react";
import { useEffect, useState } from "react";
import { GUIDE_PUBLIC_KEY } from "@/lib/guide-key";
import { CopyButton } from "./ui";

const NOTES: Record<ThemeName, string> = {
  signal: "Sign black with a yellow launcher. The default.",
  cobalt: "Bright white with a cobalt accent.",
  midnight: "Dark navy with mint.",
  paper: "Black and white with a serif face.",
  glass: "A frosted panel over your page.",
  bloom: "Rounded, warm and pink.",
  forest: "Deep green header with lime.",
};

export function ThemeGallery() {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  return (
    <ul className="mt-12 grid gap-x-8 gap-y-14 md:grid-cols-2 xl:grid-cols-3">
      {(Object.keys(themes) as ThemeName[]).map((name) => (
        <li key={name}>
          <div className="mb-3 flex items-baseline justify-between gap-3 border-b-2 border-foreground pb-2">
            <h2 className="text-[20px] font-extrabold capitalize">{name}</h2>
            <span className="flex items-center gap-1 font-mono text-[12.5px]">
              theme=&quot;{name}&quot;
              <CopyButton text={`<OneClickChat apiKey="pk_..." theme="${name}" />`} className="hover:bg-muted" />
            </span>
          </div>
          <p className="mb-4 text-[14px] text-muted-foreground">{NOTES[name]}</p>
          <div className="h-[520px]" style={{ background: name === "glass" ? "linear-gradient(160deg,#B84A0C 0 33%,#00843D 33% 66%,#A3238E 66%)" : undefined, padding: name === "glass" ? 14 : 0, borderRadius: 10 }}>
            {origin && (
              <OneClickChat
                apiKey={GUIDE_PUBLIC_KEY}
                baseUrl={origin}
                mode="inline"
                persist={false}
                theme={name}
                showBranding={false}
                style={{ height: "100%" }}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
