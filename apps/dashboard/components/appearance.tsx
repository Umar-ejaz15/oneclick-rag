"use client";

import { OneClickChat, themes, type ThemeName, type ThemeTokens } from "@oneclick-rag/react";
import { Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import type { Appearance } from "@/lib/types";
import { Button, cn, Field, Input, MoreOptions, PageHeader, Segmented, Select, Spinner, Switch, Textarea } from "./ui";

const PRESETS: { name: ThemeName; label: string; note: string }[] = [
  { name: "signal", label: "Signal", note: "Sign black and yellow" },
  { name: "cobalt", label: "Cobalt", note: "Crisp and bright" },
  { name: "midnight", label: "Midnight", note: "Dark with mint" },
  { name: "paper", label: "Paper", note: "Black, white, serif" },
  { name: "glass", label: "Glass", note: "Frosted panel" },
  { name: "bloom", label: "Bloom", note: "Rounded and warm" },
  { name: "forest", label: "Forest", note: "Deep green header" },
];

const COLORS: { key: keyof ThemeTokens; label: string }[] = [
  { key: "primary", label: "Brand colour" },
  { key: "background", label: "Window" },
  { key: "text", label: "Text" },
  { key: "headerBackground", label: "Header" },
  { key: "userBubble", label: "Visitor bubble" },
  { key: "launcherBackground", label: "Launcher" },
];

const FONTS = [
  { v: "", l: "Same as the theme" },
  { v: "inherit", l: "Use the website's font" },
  { v: "ui-sans-serif, system-ui, sans-serif", l: "System sans-serif" },
  { v: "'Iowan Old Style', Palatino, Georgia, serif", l: "Serif" },
  { v: "ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif", l: "Rounded" },
  { v: "ui-monospace, Menlo, Consolas, monospace", l: "Monospace" },
];

const isHex = (v: unknown) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

export function AppearanceStudio({ projectId, publicKey }: { projectId: string; publicKey: string }) {
  const { data } = useApi<{ project: { appearance: Appearance } }>(`/api/projects/${projectId}`);
  const [a, setA] = useState<Appearance | null>(null);
  const [saved, setSaved] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");
  const [previewKey, setPreviewKey] = useState(0);
  const [suggesting, setSuggesting] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    if (data && !a) {
      setA(data.project.appearance);
      setSaved(JSON.stringify(data.project.appearance));
    }
  }, [data, a]);

  const tokens = useMemo(() => (a ? { ...themes[a.theme], ...a.themeOverrides } : null), [a]);
  if (!a || !tokens || !origin) return <Spinner />;
  const dirty = JSON.stringify(a) !== saved;
  const set = <K extends keyof Appearance>(k: K, v: Appearance[K]) => setA({ ...a, [k]: v });
  const setTok = <K extends keyof ThemeTokens>(k: K, v: ThemeTokens[K] | undefined) => {
    const o = { ...a.themeOverrides } as Partial<ThemeTokens>;
    if (v === undefined || v === "") delete o[k];
    else o[k] = v;
    setA({ ...a, themeOverrides: o });
  };

  // One colour drives the brand; readable text is chosen for it
  const setBrand = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
    const ink = lum > 0.6 ? "#1D1D1B" : "#FFFFFF";
    setA({ ...a, themeOverrides: { ...a.themeOverrides, primary: hex, primaryText: ink, userBubble: hex, userText: ink, launcherBackground: hex, launcherText: ink } });
  };
  const suggest = async () => {
    setSuggesting(true);
    try {
      const r = await api<{ questions: string[] }>(`/api/projects/${projectId}/suggest`, { method: "POST" });
      setA({ ...a, suggestedQuestions: r.questions });
      toast.success("Written from your content. Save to publish them.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSuggesting(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const r = await api<{ project: { appearance: Appearance } }>(`/api/projects/${projectId}`, { method: "PATCH", json: { appearance: a } });
      setA(r.project.appearance);
      setSaved(JSON.stringify(r.project.appearance));
      toast.success("Saved. Live on every site using this project.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Appearance"
        description="Changes go live on every site that uses this project, without redeploying. Developers can still override anything in code."
        actions={
          <>
            {dirty && <span className="text-[13px] text-muted-foreground">Unsaved changes</span>}
            <Button variant="primary" onClick={save} loading={busy} disabled={!dirty}>Save changes</Button>
          </>
        }
      />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_480px]">
        <div className="space-y-10">
          <section>
            <h2 className="mb-3 text-[15px] font-semibold">Theme</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {PRESETS.map((p) => {
                const t = themes[p.name];
                const active = a.theme === p.name;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setA({ ...a, theme: p.name, themeOverrides: {} })}
                    aria-pressed={active}
                    className={cn("overflow-hidden rounded-[8px] border-2 text-left transition", active ? "border-foreground" : "border-border hover:border-foreground/40")}
                  >
                    <div className="flex h-[74px] flex-col gap-1.5 p-2.5" style={{ background: t.background, fontFamily: t.fontFamily }}>
                      <div className="h-3 w-3/5 rounded" style={{ background: t.headerBackground === t.background ? t.surface : t.headerBackground }} />
                      <div className="h-3 w-4/5 rounded" style={{ background: t.surface }} />
                      <div className="ml-auto h-3.5 w-2/5" style={{ background: t.userBubble, borderRadius: t.bubbleRadius / 2 }} />
                    </div>
                    <div className="border-t border-border bg-card px-3 py-2">
                      <p className="text-[13px] font-semibold">{p.label}</p>
                      <p className="text-[12px] text-muted-foreground">{p.note}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="grid gap-5 sm:grid-cols-2">
            <Field label="Brand colour" htmlFor="brand" hint="Buttons, your visitor's messages and the chat button. Text colour is picked for contrast.">
              <div className="flex items-center gap-3">
                <input id="brand" type="color" className="h-10 w-14 shrink-0 cursor-pointer rounded-[6px] border border-border" value={isHex(String(tokens.primary)) ? String(tokens.primary) : "#1d1d1b"} onChange={(e) => setBrand(e.target.value)} />
                <span className="font-mono text-[13px] text-muted-foreground">{String(tokens.primary).toUpperCase()}</span>
                {Object.keys(a.themeOverrides).length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => set("themeOverrides", {})}><RotateCcw className="h-3.5 w-3.5" /> Theme colours</Button>
                )}
              </div>
            </Field>
            <Field label="Position" htmlFor="pos">
              <Segmented
                value={a.position}
                onChange={(v) => set("position", v)}
                options={[
                  { value: "bottom-right", label: "Bottom right" },
                  { value: "bottom-left", label: "Bottom left" },
                ]}
              />
            </Field>
          </section>

          <section className="space-y-5">
            <h2 className="text-[15px] font-semibold">Words</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Assistant name" htmlFor="bn"><Input id="bn" value={a.botName} onChange={(e) => set("botName", e.target.value)} /></Field>
              <Field label="Greeting" htmlFor="wt"><Input id="wt" value={a.welcomeTitle} onChange={(e) => set("welcomeTitle", e.target.value)} /></Field>
            </div>
            <Field label="Welcome message" htmlFor="wm"><Textarea id="wm" rows={2} value={a.welcomeMessage} onChange={(e) => set("welcomeMessage", e.target.value)} /></Field>
            <Field label="Starter questions" htmlFor="sq" hint="Buttons shown before the first message. Written from your content automatically when knowledge is added.">
              <div className="space-y-2">
                {a.suggestedQuestions.map((q, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      aria-label={`Starter question ${i + 1}`}
                      value={q}
                      onChange={(e) => set("suggestedQuestions", a.suggestedQuestions.map((x, j) => (j === i ? e.target.value : x)))}
                    />
                    <Button variant="ghost" size="icon" aria-label="Remove question" onClick={() => set("suggestedQuestions", a.suggestedQuestions.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  {a.suggestedQuestions.length < 6 && (
                    <Button variant="outline" size="sm" onClick={() => set("suggestedQuestions", [...a.suggestedQuestions, ""])}><Plus className="h-3.5 w-3.5" /> Add question</Button>
                  )}
                  <Button variant="outline" size="sm" loading={suggesting} onClick={suggest}><Sparkles className="h-3.5 w-3.5" /> Write them from my content</Button>
                </div>
              </div>
            </Field>
          </section>

          <MoreOptions label="Fine-tune colours, shape, font and branding">
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                {COLORS.map((c) => {
                  const val = String(tokens[c.key]);
                  return (
                    <label key={c.key} className="flex items-center gap-2.5 rounded-[6px] border border-border bg-card p-2">
                      <input type="color" className="h-8 w-8 shrink-0" value={isHex(val) ? val : "#ffffff"} onChange={(e) => setTok(c.key, e.target.value as never)} />
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-medium">{c.label}</span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground">{isHex(val) ? val.toUpperCase() : "custom"}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label={`Window corners: ${tokens.radius}px`} htmlFor="rad">
                  <input id="rad" type="range" min={0} max={32} value={tokens.radius} onChange={(e) => setTok("radius", Number(e.target.value))} className="w-full" />
                </Field>
                <Field label={`Bubble corners: ${tokens.bubbleRadius}px`} htmlFor="brad">
                  <input id="brad" type="range" min={0} max={26} value={tokens.bubbleRadius} onChange={(e) => setTok("bubbleRadius", Number(e.target.value))} className="w-full" />
                </Field>
                <Field label="Font" htmlFor="font">
                  <Select id="font" value={a.themeOverrides.fontFamily ?? ""} onChange={(e) => setTok("fontFamily", e.target.value || undefined)}>
                    {FONTS.map((f) => <option key={f.l} value={f.v}>{f.l}</option>)}
                  </Select>
                </Field>
                <Field label="Colour scheme" htmlFor="scheme" hint="Auto follows the visitor's system.">
                  <Segmented
                    value={a.colorScheme}
                    onChange={(v) => set("colorScheme", v)}
                    options={[
                      { value: "light", label: "Light" },
                      { value: "dark", label: "Dark" },
                      { value: "auto", label: "Auto" },
                    ]}
                  />
                </Field>
                <Field label="Chat button" htmlFor="shape">
                  <Segmented
                    value={tokens.launcherShape}
                    onChange={(v) => setTok("launcherShape", v)}
                    options={[
                      { value: "squircle", label: "Rounded" },
                      { value: "circle", label: "Circle" },
                      { value: "pill", label: "With label" },
                    ]}
                  />
                </Field>
                {tokens.launcherShape === "pill" && (
                  <Field label="Button label" htmlFor="ll"><Input id="ll" placeholder="Ask us" value={a.launcherLabel} onChange={(e) => set("launcherLabel", e.target.value)} /></Field>
                )}
                <Field label="Avatar image URL" htmlFor="av"><Input id="av" placeholder="https://…/logo.png" value={a.avatarUrl} onChange={(e) => set("avatarUrl", e.target.value)} /></Field>
                <Field label="Input placeholder" htmlFor="ph"><Input id="ph" value={a.placeholder} onChange={(e) => set("placeholder", e.target.value)} /></Field>
              </div>
              <div className="divide-y divide-border rounded-[8px] border border-border bg-card px-4">
                <div className="py-2"><Switch checked={a.showSources} onChange={(v) => set("showSources", v)} label="Show sources under answers" description="Visitors can open each source and see the highlighted passage." /></div>
                <div className="py-2"><Switch checked={a.showBranding} onChange={(v) => set("showBranding", v)} label="Show “Powered by OneClick RAG”" /></div>
              </div>
            </div>
          </MoreOptions>
        </div>

        <div className="xl:sticky xl:top-8 xl:self-start">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-semibold">Live preview</p>
            <button className="text-[12.5px] text-muted-foreground hover:text-foreground" onClick={() => setPreviewKey((k) => k + 1)}>Clear chat</button>
          </div>
          <div className="overflow-hidden rounded-[8px] border border-border bg-muted shadow-sm dark:bg-[#151412]">
            <div className="flex items-center gap-1.5 border-b border-black/5 bg-white/70 px-3 py-2 dark:border-white/5 dark:bg-white/5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              <span className="ml-3 h-5 flex-1 rounded-md bg-black/5 dark:bg-white/10" />
            </div>
            <div className={cn("relative flex h-[680px] flex-col p-4", a.position === "bottom-left" ? "items-start" : "items-end")}>
              <div className="absolute inset-x-6 top-6 space-y-3 opacity-60" aria-hidden="true">
                <div className="h-5 w-1/3 rounded bg-black/10 dark:bg-white/10" />
                <div className="h-3 w-3/4 rounded bg-black/5 dark:bg-white/5" />
                <div className="h-3 w-2/3 rounded bg-black/5 dark:bg-white/5" />
              </div>
              <div className="relative z-10 w-full max-w-[400px] flex-1">
                <OneClickChat
                  key={previewKey}
                  apiKey={publicKey}
                  baseUrl={origin}
                  mode="inline"
                  persist={false}
                  theme={tokens}
                  colorScheme={a.colorScheme}
                  botName={a.botName}
                  avatarUrl={a.avatarUrl || undefined}
                  welcomeTitle={a.welcomeTitle}
                  welcomeMessage={a.welcomeMessage}
                  suggestedQuestions={a.suggestedQuestions.filter(Boolean)}
                  placeholder={a.placeholder}
                  showSources={a.showSources}
                  showBranding={a.showBranding}
                  style={{ height: "100%" }}
                />
              </div>
              <PreviewLauncher tokens={tokens} label={a.launcherLabel} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function PreviewLauncher({ tokens, label }: { tokens: ThemeTokens; label: string }) {
  const pill = tokens.launcherShape === "pill";
  return (
    <div
      className="relative z-10 mt-3 flex h-[52px] items-center justify-center gap-2 text-sm font-semibold"
      style={{
        background: tokens.launcherBackground,
        color: tokens.launcherText,
        borderRadius: tokens.launcherShape === "squircle" ? 17 : 999,
        width: pill ? "auto" : 52,
        padding: pill ? "0 20px 0 16px" : 0,
        boxShadow: "0 12px 30px -10px rgba(15,18,40,.5)",
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" />
      </svg>
      {pill && <span>{label || "Ask us"}</span>}
    </div>
  );
}
