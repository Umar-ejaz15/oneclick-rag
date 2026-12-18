"use client";

import { OneClickChat, themes, type ThemeName, type ThemeTokens } from "@oneclick-rag/react";
import { BookOpen, CircleHelp, Headset, MessageSquare, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CopyButton } from "./ui";
import { cn } from "@/lib/cn";

const THEMES: { name: ThemeName; label: string }[] = [
  { name: "signal", label: "Signal" },
  { name: "cobalt", label: "Cobalt" },
  { name: "midnight", label: "Midnight" },
  { name: "paper", label: "Paper" },
  { name: "glass", label: "Glass" },
  { name: "bloom", label: "Bloom" },
  { name: "forest", label: "Forest" },
];
const BRANDS = ["", "#E11D48", "#0F766E", "#7C3AED", "#EA580C", "#0369A1"];
const ICONS = [
  { v: "chat", Icon: MessageSquare, l: "Chat" },
  { v: "sparkle", Icon: Sparkles, l: "Sparkle" },
  { v: "help", Icon: CircleHelp, l: "Question" },
  { v: "headset", Icon: Headset, l: "Support" },
  { v: "book", Icon: BookOpen, l: "Docs" },
] as const;

type Opts = {
  theme: ThemeName;
  brand: string;
  launcherIcon: ThemeTokens["launcherIcon"];
  launcherShape: ThemeTokens["launcherShape"];
  density: ThemeTokens["density"];
  messageStyle: ThemeTokens["messageStyle"];
  suggestionStyle: ThemeTokens["suggestionStyle"];
  headerStyle: ThemeTokens["headerStyle"];
  inputStyle: ThemeTokens["inputStyle"];
  radius: number;
  teaser: boolean;
};

const START: Opts = {
  theme: "signal",
  brand: "",
  launcherIcon: "chat",
  launcherShape: "squircle",
  density: "comfortable",
  messageStyle: "plain",
  suggestionStyle: "list",
  headerStyle: "solid",
  inputStyle: "filled",
  radius: themes.signal.radius,
  teaser: false,
};

function ink(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 > 0.6 ? "#1D1D1B" : "#FFFFFF";
}

function Choice<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div>
      <p className="mb-1.5 text-[12.5px] font-semibold text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-[5px] border px-2.5 py-1 text-[13px] font-semibold transition",
              value === o.value ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/40",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Lets visitors style a real, working chat and copy the code for it */
export function LandingCustomizer({ apiKey }: { apiKey: string }) {
  const [origin, setOrigin] = useState("");
  const [o, setO] = useState<Opts>(START);
  const [open, setOpen] = useState(true);
  useEffect(() => setOrigin(window.location.origin), []);
  const set = <K extends keyof Opts>(k: K, v: Opts[K]) => setO((x) => ({ ...x, [k]: v }));

  const overrides = useMemo(() => {
    const t: Partial<ThemeTokens> = {};
    const base = themes[o.theme];
    if (o.brand) {
      Object.assign(t, { primary: o.brand, primaryText: ink(o.brand), userBubble: o.brand, userText: ink(o.brand), launcherBackground: o.brand, launcherText: ink(o.brand) });
      // Themes whose header is their main colour get the brand header too
      if (base.headerBackground.toLowerCase() === base.primary.toLowerCase()) Object.assign(t, { headerBackground: o.brand, headerText: ink(o.brand) });
    }
    (["launcherIcon", "launcherShape", "density", "messageStyle", "suggestionStyle", "headerStyle", "inputStyle", "radius"] as const).forEach((k) => {
      if (o[k] !== base[k]) (t as Record<string, unknown>)[k] = o[k];
    });
    return t;
  }, [o]);

  const code = useMemo(() => {
    const lines = [`<OneClickChat`, `  apiKey="pk_..."`];
    if (o.theme !== "signal") lines.push(`  theme="${o.theme}"`);
    const entries = Object.entries(overrides);
    if (entries.length) {
      lines.push(`  themeOverrides={{`);
      for (const [k, v] of entries) lines.push(`    ${k}: ${typeof v === "number" ? v : `"${v}"`},`);
      lines.push(`  }}`);
    }
    if (o.teaser) lines.push(`  teaser="Questions about setup? Ask me."`);
    if (o.launcherShape === "pill") lines.push(`  launcherLabel="Ask us"`);
    lines.push(`/>`);
    return lines.join("\n");
  }, [o, overrides]);

  const changeTheme = (name: ThemeName) => {
    const t = themes[name];
    setO((x) => ({
      ...x,
      theme: name,
      launcherIcon: t.launcherIcon,
      launcherShape: t.launcherShape,
      density: t.density,
      messageStyle: t.messageStyle,
      suggestionStyle: t.suggestionStyle,
      headerStyle: t.headerStyle,
      inputStyle: t.inputStyle,
      radius: t.radius,
    }));
  };

  return (
    <div className="grid overflow-hidden rounded-[10px] border border-border bg-card lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="space-y-5 border-b border-border p-5 sm:p-6 lg:border-b-0 lg:border-r">
        <div>
          <p className="mb-1.5 text-[12.5px] font-semibold text-muted-foreground">Theme</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Theme">
            {THEMES.map((t) => {
              const th = themes[t.name];
              return (
                <button
                  key={t.name}
                  type="button"
                  role="radio"
                  aria-checked={o.theme === t.name}
                  onClick={() => changeTheme(t.name)}
                  className={cn("flex items-center gap-2 rounded-full border-2 py-1 pl-1 pr-3 text-[13px] font-semibold transition", o.theme === t.name ? "border-foreground" : "border-border hover:border-foreground/40")}
                >
                  <span className="grid h-6 w-6 place-items-center rounded-full" style={{ background: th.headerBackground }}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: th.primary === th.headerBackground ? th.launcherBackground : th.primary }} />
                  </span>
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-[12.5px] font-semibold text-muted-foreground">Brand colour</p>
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Brand colour">
            {BRANDS.map((b) => (
              <button
                key={b || "theme"}
                type="button"
                role="radio"
                aria-checked={o.brand === b}
                aria-label={b ? `Brand colour ${b}` : "Theme colour"}
                onClick={() => set("brand", b)}
                className={cn("grid h-8 w-8 place-items-center rounded-full border-2 transition", o.brand === b ? "border-foreground" : "border-transparent hover:border-foreground/30")}
              >
                <span className="h-6 w-6 rounded-full border border-black/10" style={{ background: b || `conic-gradient(${themes[o.theme].primary} 0 50%, ${themes[o.theme].headerBackground} 0)` }} />
              </button>
            ))}
            <label className="ml-1 inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold">
              <input type="color" value={o.brand || "#1d1d1b"} onChange={(e) => set("brand", e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-border" aria-label="Pick any colour" />
              Any
            </label>
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-[12.5px] font-semibold text-muted-foreground">Chat button</p>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Chat button icon">
            {ICONS.map((ic) => (
              <button
                key={ic.v}
                type="button"
                role="radio"
                aria-checked={o.launcherIcon === ic.v}
                onClick={() => {
                  set("launcherIcon", ic.v);
                  setOpen(false);
                }}
                title={ic.l}
                className={cn("grid h-9 w-9 place-items-center rounded-[6px] border-2 transition", o.launcherIcon === ic.v ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/40")}
              >
                <ic.Icon className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">{ic.l}</span>
              </button>
            ))}
            <span className="mx-1 w-px self-stretch bg-border" />
            <Choice label="" value={o.launcherShape} onChange={(v) => { set("launcherShape", v); setOpen(false); }} options={[{ value: "squircle", label: "Rounded" }, { value: "circle", label: "Circle" }, { value: "pill", label: "Label" }]} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Choice label="Spacing" value={o.density} onChange={(v) => set("density", v)} options={[{ value: "compact", label: "Compact" }, { value: "comfortable", label: "Comfy" }, { value: "spacious", label: "Airy" }]} />
          <Choice label="Answers" value={o.messageStyle} onChange={(v) => set("messageStyle", v)} options={[{ value: "plain", label: "Plain" }, { value: "bubbles", label: "Bubbles" }]} />
          <Choice label="Starter questions" value={o.suggestionStyle} onChange={(v) => set("suggestionStyle", v)} options={[{ value: "list", label: "List" }, { value: "chips", label: "Chips" }]} />
          <Choice label="Header" value={o.headerStyle} onChange={(v) => set("headerStyle", v)} options={[{ value: "solid", label: "Solid" }, { value: "minimal", label: "Minimal" }]} />
          <Choice label="Message box" value={o.inputStyle} onChange={(v) => set("inputStyle", v)} options={[{ value: "filled", label: "Filled" }, { value: "outlined", label: "Outlined" }, { value: "underline", label: "Line" }]} />
          <div>
            <label htmlFor="lc-radius" className="mb-1.5 block text-[12.5px] font-semibold text-muted-foreground">Corners: {o.radius}px</label>
            <input id="lc-radius" type="range" min={0} max={28} value={o.radius} onChange={(e) => set("radius", Number(e.target.value))} className="w-full" />
          </div>
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px] font-semibold">
          <input type="checkbox" checked={o.teaser} onChange={(e) => { set("teaser", e.target.checked); if (e.target.checked) setOpen(false); }} className="h-4 w-4 accent-[var(--foreground)]" />
          Teaser bubble next to the closed button
        </label>
        <div className="relative">
          <pre className="max-h-[230px] overflow-auto rounded-[6px] bg-sign p-4 font-mono text-[12.5px] leading-relaxed text-sign-foreground"><code>{code}</code></pre>
          <CopyButton text={code} label="Copy" className="absolute right-2 top-2 bg-white/10 px-2.5 text-sign-foreground hover:bg-white/20" />
        </div>
      </div>

      <div className="relative min-h-[640px] bg-muted [transform:translateZ(0)]" aria-label="Live preview">
        <div className="absolute inset-x-6 top-6 space-y-3 opacity-50" aria-hidden="true">
          <div className="h-5 w-2/5 rounded bg-foreground/10" />
          <div className="h-3 w-3/4 rounded bg-foreground/5" />
          <div className="h-3 w-2/3 rounded bg-foreground/5" />
          <div className="h-24 w-full rounded bg-foreground/5" />
        </div>
        {origin && (
          <OneClickChat
            key={o.theme}
            apiKey={apiKey}
            baseUrl={origin}
            mode="floating"
            open={open}
            onOpenChange={setOpen}
            persist={false}
            theme={o.theme}
            themeOverrides={{ ...overrides, width: 380, height: 540 }}
            launcherLabel={o.launcherShape === "pill" ? "Ask us" : undefined}
            teaser={o.teaser ? "Questions about setup? Ask me." : ""}
            showBranding={false}
          />
        )}
      </div>
    </div>
  );
}
