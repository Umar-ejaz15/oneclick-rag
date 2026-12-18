"use client";

import { OneClickChat, themes, type ThemeName, type ThemeTokens } from "@oneclick-rag/react";
import { BookOpen, CircleHelp, Headset, ImageIcon, MessageSquare, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import type { Appearance } from "@/lib/types";
import { Button, cn, Field, Input, PageHeader, Segmented, Select, Spinner, Switch, Tabs, Textarea } from "./ui";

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

const SHADOWS = [
  { k: "none", l: "None", v: "none" },
  { k: "soft", l: "Soft", v: "0 10px 30px -12px rgba(22, 24, 39, 0.25)" },
  { k: "lifted", l: "Lifted", v: "0 24px 60px -18px rgba(22, 24, 39, 0.35), 0 6px 18px -6px rgba(22, 24, 39, 0.18)" },
  { k: "deep", l: "Deep", v: "0 40px 90px -20px rgba(10, 12, 24, 0.55), 0 10px 30px -8px rgba(10, 12, 24, 0.3)" },
];

const ICONS = [
  { v: "chat", l: "Chat", Icon: MessageSquare },
  { v: "sparkle", l: "Sparkle", Icon: Sparkles },
  { v: "help", l: "Question", Icon: CircleHelp },
  { v: "headset", l: "Support", Icon: Headset },
  { v: "book", l: "Docs", Icon: BookOpen },
  { v: "avatar", l: "My avatar", Icon: ImageIcon },
] as const;

const DETAILS: { k: keyof Appearance; l: string; d: string }[] = [
  { k: "showSources", l: "Sources under answers", d: "Visitors can open each source and see the highlighted passage." },
  { k: "showRoute", l: "How the answer was found", d: "Shows the line used, like “Tree reasoning over 2 sections”." },
  { k: "showGrounding", l: "Grounding score", d: "“92% grounded”: how much of the answer its sources back up." },
  { k: "showFeedback", l: "Thumbs up and down", d: "Ratings show up in Insights and the Inbox." },
  { k: "showCopy", l: "Copy button", d: "Copies the answer without citation numbers." },
  { k: "showAvatars", l: "Avatar beside answers", d: "" },
  { k: "showTimestamps", l: "Message times", d: "" },
  { k: "showStatusDot", l: "Online dot in the header", d: "" },
  { k: "showBranding", l: "“Powered by OneClick RAG”", d: "" },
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
  const [tab, setTab] = useState<"style" | "layout" | "words" | "button" | "details">("style");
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
    const base = themes[a.theme];
    const header = base.headerBackground.toLowerCase() === base.primary.toLowerCase() ? { headerBackground: hex, headerText: ink } : {};
    setA({ ...a, themeOverrides: { ...a.themeOverrides, primary: hex, primaryText: ink, userBubble: hex, userText: ink, launcherBackground: hex, launcherText: ink, ...header } });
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
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_460px]">
        <div className="min-w-0">
          <Tabs
            className="mb-6"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "style", label: "Style" },
              { value: "layout", label: "Layout" },
              { value: "words", label: "Words" },
              { value: "button", label: "Chat button" },
              { value: "details", label: "Details" },
            ]}
          />

          {tab === "style" && (
            <div className="space-y-8">
              <section>
                <h2 className="mb-3 text-[15px] font-semibold">Theme</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                        <div className="flex h-[64px] flex-col gap-1.5 p-2.5" style={{ background: t.background, fontFamily: t.fontFamily }}>
                          <div className="h-3 w-3/5 rounded" style={{ background: t.headerBackground === t.background ? t.surface : t.headerBackground }} />
                          <div className="h-3 w-4/5 rounded" style={{ background: t.surface }} />
                          <div className="ml-auto h-3.5 w-2/5" style={{ background: t.userBubble, borderRadius: t.bubbleRadius / 2 }} />
                        </div>
                        <div className="border-t border-border bg-card px-3 py-2">
                          <p className="text-[13px] font-semibold">{p.label}</p>
                          <p className="truncate text-[12px] text-muted-foreground">{p.note}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
              <section className="grid gap-5 sm:grid-cols-2">
                <Field label="Brand colour" htmlFor="brand" hint="Buttons, visitor messages and the chat button. Text colour is picked for contrast.">
                  <div className="flex items-center gap-3">
                    <input id="brand" type="color" className="h-10 w-14 shrink-0 cursor-pointer rounded-[6px] border border-border" value={isHex(String(tokens.primary)) ? String(tokens.primary) : "#1d1d1b"} onChange={(e) => setBrand(e.target.value)} />
                    <span className="font-mono text-[13px] text-muted-foreground">{String(tokens.primary).toUpperCase()}</span>
                  </div>
                </Field>
                <Field label="Colour scheme" htmlFor="scheme" hint="Auto follows the visitor's system.">
                  <Segmented value={a.colorScheme} onChange={(v) => set("colorScheme", v)} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "auto", label: "Auto" }]} />
                </Field>
              </section>
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold">Every colour</h2>
                  {Object.keys(a.themeOverrides).length > 0 && (
                    <Button variant="ghost" size="sm" onClick={() => set("themeOverrides", {})}><RotateCcw className="h-3.5 w-3.5" /> Reset to theme</Button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
              </section>
              <section className="grid gap-5 sm:grid-cols-2">
                <Field label="Font" htmlFor="font">
                  <Select id="font" value={a.themeOverrides.fontFamily ?? ""} onChange={(e) => setTok("fontFamily", e.target.value || undefined)}>
                    {FONTS.map((f) => <option key={f.l} value={f.v}>{f.l}</option>)}
                  </Select>
                </Field>
                <Field label={`Shadow`} htmlFor="shadow">
                  <Segmented
                    value={SHADOWS.find((x) => x.v === tokens.shadow)?.k ?? "custom"}
                    onChange={(k) => setTok("shadow", SHADOWS.find((x) => x.k === k)?.v)}
                    options={SHADOWS.map((x) => ({ value: x.k, label: x.l }))}
                  />
                </Field>
                <Field label={`Frosted glass: ${tokens.backdropBlur}px`} htmlFor="blur" hint="Works best with a see-through window colour.">
                  <input id="blur" type="range" min={0} max={30} value={tokens.backdropBlur} onChange={(e) => setTok("backdropBlur", Number(e.target.value))} className="w-full" />
                </Field>
                <Field label={`Border: ${tokens.borderWidth}px`} htmlFor="bw">
                  <input id="bw" type="range" min={0} max={3} value={tokens.borderWidth} onChange={(e) => setTok("borderWidth", Number(e.target.value))} className="w-full" />
                </Field>
              </section>
            </div>
          )}

          {tab === "layout" && (
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Spacing" htmlFor="density">
                <Segmented value={tokens.density} onChange={(v) => setTok("density", v)} options={[{ value: "compact", label: "Compact" }, { value: "comfortable", label: "Comfortable" }, { value: "spacious", label: "Spacious" }]} />
              </Field>
              <Field label={`Text size: ${tokens.fontSize}px`} htmlFor="fs">
                <input id="fs" type="range" min={12} max={18} step={0.5} value={tokens.fontSize} onChange={(e) => setTok("fontSize", Number(e.target.value))} className="w-full" />
              </Field>
              <Field label="Header" htmlFor="hs" hint="Minimal blends the header into the window.">
                <Segmented value={tokens.headerStyle} onChange={(v) => setTok("headerStyle", v)} options={[{ value: "solid", label: "Solid bar" }, { value: "minimal", label: "Minimal" }]} />
              </Field>
              <Field label="Answers" htmlFor="ms">
                <Segmented value={tokens.messageStyle} onChange={(v) => setTok("messageStyle", v)} options={[{ value: "plain", label: "Plain text" }, { value: "bubbles", label: "In bubbles" }]} />
              </Field>
              <Field label="Starter questions" htmlFor="ss">
                <Segmented value={tokens.suggestionStyle} onChange={(v) => setTok("suggestionStyle", v)} options={[{ value: "list", label: "List" }, { value: "chips", label: "Chips" }]} />
              </Field>
              <Field label="Message box" htmlFor="is">
                <Segmented value={tokens.inputStyle} onChange={(v) => setTok("inputStyle", v)} options={[{ value: "filled", label: "Filled" }, { value: "outlined", label: "Outlined" }, { value: "underline", label: "Underline" }]} />
              </Field>
              <Field label={`Window corners: ${tokens.radius}px`} htmlFor="rad">
                <input id="rad" type="range" min={0} max={32} value={tokens.radius} onChange={(e) => setTok("radius", Number(e.target.value))} className="w-full" />
              </Field>
              <Field label={`Bubble corners: ${tokens.bubbleRadius}px`} htmlFor="brad">
                <input id="brad" type="range" min={0} max={26} value={tokens.bubbleRadius} onChange={(e) => setTok("bubbleRadius", Number(e.target.value))} className="w-full" />
              </Field>
              <Field label={`Window width: ${tokens.width}px`} htmlFor="ww" hint="Floating mode. Phones always get full screen.">
                <input id="ww" type="range" min={320} max={560} step={10} value={tokens.width} onChange={(e) => setTok("width", Number(e.target.value))} className="w-full" />
              </Field>
              <Field label={`Window height: ${tokens.height}px`} htmlFor="wh">
                <input id="wh" type="range" min={440} max={820} step={10} value={tokens.height} onChange={(e) => setTok("height", Number(e.target.value))} className="w-full" />
              </Field>
            </div>
          )}

          {tab === "words" && (
            <div className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Assistant name" htmlFor="bn"><Input id="bn" value={a.botName} onChange={(e) => set("botName", e.target.value)} /></Field>
                <Field label="Line under the name" htmlFor="sub" hint="Empty shows “Answers from your project”."><Input id="sub" placeholder="Usually replies instantly" value={a.headerSubtitle} onChange={(e) => set("headerSubtitle", e.target.value)} /></Field>
                <Field label="Greeting" htmlFor="wt"><Input id="wt" value={a.welcomeTitle} onChange={(e) => set("welcomeTitle", e.target.value)} /></Field>
                <Field label="Input placeholder" htmlFor="ph"><Input id="ph" value={a.placeholder} onChange={(e) => set("placeholder", e.target.value)} /></Field>
              </div>
              <Field label="Welcome message" htmlFor="wm"><Textarea id="wm" rows={2} value={a.welcomeMessage} onChange={(e) => set("welcomeMessage", e.target.value)} /></Field>
              <Field label="Starter questions" htmlFor="sq" hint="Written from your content automatically when knowledge is added.">
                <div className="space-y-2">
                  {a.suggestedQuestions.map((q, i) => (
                    <div key={i} className="flex gap-2">
                      <Input aria-label={`Starter question ${i + 1}`} value={q} onChange={(e) => set("suggestedQuestions", a.suggestedQuestions.map((x, j) => (j === i ? e.target.value : x)))} />
                      <Button variant="ghost" size="icon" aria-label="Remove question" onClick={() => set("suggestedQuestions", a.suggestedQuestions.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2">
                    {a.suggestedQuestions.length < 6 && <Button variant="outline" size="sm" onClick={() => set("suggestedQuestions", [...a.suggestedQuestions, ""])}><Plus className="h-3.5 w-3.5" /> Add question</Button>}
                    <Button variant="outline" size="sm" loading={suggesting} onClick={suggest}><Sparkles className="h-3.5 w-3.5" /> Write them from my content</Button>
                  </div>
                </div>
              </Field>
              <Field label="Small print above the message box" htmlFor="disc" hint="For example a privacy note or “AI answers can be wrong”."><Input id="disc" placeholder="Answers come from our help center and can be wrong." value={a.disclaimer} onChange={(e) => set("disclaimer", e.target.value)} /></Field>
              <Field label="Avatar image URL" htmlFor="av" hint="Square image. Also usable as the chat button."><Input id="av" placeholder="https://…/logo.png" value={a.avatarUrl} onChange={(e) => set("avatarUrl", e.target.value)} /></Field>
            </div>
          )}

          {tab === "button" && (
            <div className="space-y-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <Field label="Shape" htmlFor="shape">
                  <Segmented value={tokens.launcherShape} onChange={(v) => setTok("launcherShape", v)} options={[{ value: "squircle", label: "Rounded" }, { value: "circle", label: "Circle" }, { value: "pill", label: "With label" }]} />
                </Field>
                {tokens.launcherShape === "pill" ? (
                  <Field label="Button label" htmlFor="ll"><Input id="ll" placeholder="Ask us" value={a.launcherLabel} onChange={(e) => set("launcherLabel", e.target.value)} /></Field>
                ) : <div className="hidden sm:block" />}
                <div className="sm:col-span-2">
                  <p className="mb-2 text-[13px] font-semibold">Icon</p>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Chat button icon">
                    {ICONS.map((ic) => (
                      <button
                        key={ic.v}
                        type="button"
                        role="radio"
                        aria-checked={tokens.launcherIcon === ic.v}
                        disabled={ic.v === "avatar" && !a.avatarUrl}
                        title={ic.v === "avatar" && !a.avatarUrl ? "Add an avatar image on the Words tab first" : ic.l}
                        onClick={() => setTok("launcherIcon", ic.v)}
                        className={cn("flex items-center gap-2 rounded-[6px] border-2 px-3 py-2 text-[13px] font-semibold transition disabled:opacity-40", tokens.launcherIcon === ic.v ? "border-foreground bg-card" : "border-border hover:border-foreground/40")}
                      >
                        <ic.Icon className="h-4 w-4" /> {ic.l}
                      </button>
                    ))}
                  </div>
                </div>
                <Field label={`Size: ${tokens.launcherSize}px`} htmlFor="lsz">
                  <input id="lsz" type="range" min={44} max={76} value={tokens.launcherSize} onChange={(e) => setTok("launcherSize", Number(e.target.value))} className="w-full" />
                </Field>
                <Field label="Corner" htmlFor="pos">
                  <Segmented value={a.position} onChange={(v) => set("position", v)} options={[{ value: "bottom-right", label: "Bottom right" }, { value: "bottom-left", label: "Bottom left" }]} />
                </Field>
                <Field label={`From the side: ${tokens.offsetX}px`} htmlFor="ox">
                  <input id="ox" type="range" min={8} max={80} value={tokens.offsetX} onChange={(e) => setTok("offsetX", Number(e.target.value))} className="w-full" />
                </Field>
                <Field label={`From the bottom: ${tokens.offsetY}px`} htmlFor="oy" hint="Raise it above a cookie banner or bottom bar.">
                  <input id="oy" type="range" min={8} max={140} value={tokens.offsetY} onChange={(e) => setTok("offsetY", Number(e.target.value))} className="w-full" />
                </Field>
                <Field label="Opening animation" htmlFor="anim">
                  <Segmented value={tokens.animation} onChange={(v) => setTok("animation", v)} options={[{ value: "pop", label: "Pop" }, { value: "slide", label: "Slide" }, { value: "fade", label: "Fade" }, { value: "none", label: "None" }]} />
                </Field>
              </div>
              <div className="grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
                <Field label="Teaser bubble" htmlFor="teaser" hint="Shown next to the closed button, once per visit. Close the preview chat to see it.">
                  <Input id="teaser" placeholder="Questions about delivery? Ask me." value={a.teaser} onChange={(e) => set("teaser", e.target.value)} />
                </Field>
                <Field label="Open by itself" htmlFor="auto" hint="Once per visit, never after the visitor closed it.">
                  <Select id="auto" value={a.autoOpenSeconds} onChange={(e) => set("autoOpenSeconds", Number(e.target.value))}>
                    <option value={0}>Never</option>
                    <option value={5}>After 5 seconds</option>
                    <option value={15}>After 15 seconds</option>
                    <option value={30}>After 30 seconds</option>
                    <option value={60}>After a minute</option>
                  </Select>
                </Field>
                <div className="sm:col-span-2">
                  <Switch checked={a.hideOnMobile} onChange={(v) => set("hideOnMobile", v)} label="Hide on phones" description="For sites where the bottom corner is already busy on small screens." />
                </div>
              </div>
            </div>
          )}

          {tab === "details" && (
            <div className="divide-y divide-border rounded-[8px] border border-border bg-card px-4">
              {DETAILS.map((d) => (
                <div key={d.k} className="py-2.5">
                  <Switch checked={a[d.k] as boolean} onChange={(v) => set(d.k, v as never)} label={d.l} description={d.d} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:sticky xl:top-8 xl:self-start">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-semibold">Live preview</p>
            <button className="text-[12.5px] text-muted-foreground hover:text-foreground" onClick={() => setPreviewKey((k) => k + 1)}>Restart</button>
          </div>
          <div className="overflow-hidden rounded-[8px] border border-border bg-muted shadow-sm dark:bg-[#151412]">
            <div className="flex items-center gap-1.5 border-b border-black/5 bg-white/70 px-3 py-2 dark:border-white/5 dark:bg-white/5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              <span className="ml-3 h-5 flex-1 rounded-md bg-black/5 dark:bg-white/10" />
            </div>
            {/* transform makes this box the containing block for the widget's fixed position */}
            <div className="relative h-[720px] overflow-hidden [transform:translateZ(0)]">
              <div className="absolute inset-x-6 top-6 space-y-3 opacity-60" aria-hidden="true">
                <div className="h-5 w-1/3 rounded bg-black/10 dark:bg-white/10" />
                <div className="h-3 w-3/4 rounded bg-black/5 dark:bg-white/5" />
                <div className="h-3 w-2/3 rounded bg-black/5 dark:bg-white/5" />
              </div>
              <OneClickChat
                key={previewKey}
                apiKey={publicKey}
                baseUrl={origin}
                mode="floating"
                defaultOpen
                persist={false}
                theme={{ ...tokens, width: Math.min(tokens.width, 420), height: Math.min(tokens.height, 600) }}
                colorScheme={a.colorScheme}
                botName={a.botName}
                avatarUrl={a.avatarUrl || undefined}
                welcomeTitle={a.welcomeTitle}
                welcomeMessage={a.welcomeMessage}
                suggestedQuestions={a.suggestedQuestions.filter(Boolean)}
                placeholder={a.placeholder}
                position={a.position}
                launcherLabel={a.launcherLabel || undefined}
                showSources={a.showSources}
                showBranding={a.showBranding}
                headerSubtitle={a.headerSubtitle}
                showStatusDot={a.showStatusDot}
                showTimestamps={a.showTimestamps}
                showAvatars={a.showAvatars}
                showFeedback={a.showFeedback}
                showCopy={a.showCopy}
                showRoute={a.showRoute}
                showGrounding={a.showGrounding}
                disclaimer={a.disclaimer}
                teaser={a.teaser}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
