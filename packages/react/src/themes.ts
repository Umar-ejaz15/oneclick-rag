import type { ThemeName, ThemeTokens } from "./types";

const base: ThemeTokens = {
  colorScheme: "light",
  primary: "#3346F5",
  primaryText: "#FFFFFF",
  background: "#FFFFFF",
  surface: "#F3F4F8",
  text: "#161827",
  mutedText: "#5D6275",
  border: "#E3E5EE",
  highlight: "rgba(255, 226, 77, 0.55)",
  headerBackground: "#FFFFFF",
  headerText: "#161827",
  userBubble: "#3346F5",
  userText: "#FFFFFF",
  radius: 20,
  bubbleRadius: 18,
  fontFamily: "inherit",
  shadow: "0 24px 60px -18px rgba(22, 24, 39, 0.35), 0 6px 18px -6px rgba(22, 24, 39, 0.18)",
  backdropBlur: 0,
  launcherBackground: "#3346F5",
  launcherText: "#FFFFFF",
  launcherShape: "squircle",
  width: 400,
  height: 640,
};

/** The default: wayfinding-sign black, white and signal yellow */
const signal: ThemeTokens = {
  ...base,
  primary: "#1D1D1B",
  primaryText: "#FFFFFF",
  background: "#FFFFFF",
  surface: "#F1F2EF",
  text: "#1D1D1B",
  mutedText: "#5A5B57",
  border: "#DADBD6",
  highlight: "rgba(255, 199, 44, 0.55)",
  headerBackground: "#2B2A27",
  headerText: "#FFFFFF",
  userBubble: "#1D1D1B",
  userText: "#FFFFFF",
  radius: 10,
  bubbleRadius: 10,
  shadow: "0 18px 40px -16px rgba(29, 29, 27, 0.4), 0 2px 6px -2px rgba(29, 29, 27, 0.2)",
  launcherBackground: "#FFC72C",
  launcherText: "#1D1D1B",
  launcherShape: "squircle",
};

export const themes: Record<ThemeName, ThemeTokens> = {
  signal,
  cobalt: base,
  midnight: {
    ...base,
    colorScheme: "dark",
    primary: "#3DDBB0",
    primaryText: "#05241B",
    background: "#0F1222",
    surface: "#1A1E33",
    text: "#E9EBF5",
    mutedText: "#9097B1",
    border: "#272C46",
    highlight: "rgba(61, 219, 176, 0.28)",
    headerBackground: "#0F1222",
    headerText: "#E9EBF5",
    userBubble: "#2A3052",
    userText: "#F1F2FA",
    launcherBackground: "#0F1222",
    launcherText: "#3DDBB0",
    shadow: "0 30px 70px -20px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255,255,255,0.04)",
  },
  paper: {
    ...base,
    primary: "#111111",
    primaryText: "#FFFFFF",
    background: "#FFFFFF",
    surface: "#F4F3EF",
    text: "#111111",
    mutedText: "#66645E",
    border: "#E4E2DC",
    highlight: "rgba(255, 214, 10, 0.5)",
    headerBackground: "#FFFFFF",
    headerText: "#111111",
    userBubble: "#F4F3EF",
    userText: "#111111",
    radius: 8,
    bubbleRadius: 6,
    fontFamily: "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif",
    shadow: "0 1px 0 rgba(0,0,0,0.04), 0 18px 40px -20px rgba(0,0,0,0.35)",
    launcherBackground: "#111111",
    launcherShape: "circle",
  },
  glass: {
    ...base,
    primary: "#0E6BFF",
    background: "rgba(255, 255, 255, 0.72)",
    surface: "rgba(255, 255, 255, 0.65)",
    text: "#0B1530",
    mutedText: "#4A5677",
    border: "rgba(255, 255, 255, 0.75)",
    highlight: "rgba(14, 107, 255, 0.18)",
    headerBackground: "rgba(255, 255, 255, 0.35)",
    headerText: "#0B1530",
    userBubble: "#0E6BFF",
    radius: 26,
    bubbleRadius: 20,
    backdropBlur: 22,
    shadow: "0 30px 80px -24px rgba(11, 21, 48, 0.45), inset 0 1px 0 rgba(255,255,255,0.8)",
    launcherBackground: "#0E6BFF",
    launcherShape: "circle",
  },
  bloom: {
    ...base,
    primary: "#BF2C62",
    background: "#FFF9FB",
    surface: "#FDEEF3",
    text: "#2B1420",
    mutedText: "#7A5966",
    border: "#F5DCE5",
    highlight: "rgba(255, 196, 120, 0.55)",
    headerBackground: "#BF2C62",
    headerText: "#FFFFFF",
    userBubble: "#BF2C62",
    radius: 28,
    bubbleRadius: 22,
    launcherBackground: "#BF2C62",
    launcherShape: "pill",
  },
  forest: {
    ...base,
    primary: "#1F7A5A",
    background: "#FBFCFA",
    surface: "#EDF3EF",
    text: "#13241D",
    mutedText: "#57695F",
    border: "#DCE6DF",
    highlight: "rgba(190, 242, 100, 0.55)",
    headerBackground: "#13241D",
    headerText: "#E6F2EC",
    userBubble: "#1F7A5A",
    radius: 14,
    bubbleRadius: 14,
    launcherBackground: "#13241D",
    launcherText: "#BEF264",
    launcherShape: "squircle",
  },
};

export const themeNames = Object.keys(themes) as ThemeName[];

/** Build a theme from a preset plus your own tokens */
export function createTheme(preset: ThemeName = "signal", overrides: Partial<ThemeTokens> = {}): ThemeTokens {
  return { ...(themes[preset] ?? signal), ...stripUndefined(overrides) };
}

/** Dark version of any light theme. Keeps the brand colour, swaps the neutrals */
export function toDark(t: ThemeTokens): ThemeTokens {
  if (t.colorScheme === "dark") return t;
  return {
    ...t,
    colorScheme: "dark",
    background: "#10131F",
    surface: "#1B1F2E",
    text: "#ECEEF6",
    mutedText: "#9AA0B8",
    border: "#2A2F42",
    headerBackground: t.headerBackground.toLowerCase() === "#ffffff" || t.headerBackground.startsWith("rgba(255") ? "#10131F" : t.headerBackground,
    headerText: t.headerBackground.toLowerCase() === "#ffffff" || t.headerBackground.startsWith("rgba(255") ? "#ECEEF6" : t.headerText,
    userBubble: t.userBubble === t.surface ? "#2A3048" : t.userBubble,
    userText: t.userBubble === t.surface ? "#ECEEF6" : t.userText,
    backdropBlur: 0,
  };
}

export function themeToCssVars(t: ThemeTokens): Record<string, string> {
  return {
    "--ocr-primary": t.primary,
    "--ocr-primary-text": t.primaryText,
    "--ocr-bg": t.background,
    "--ocr-surface": t.surface,
    "--ocr-text": t.text,
    "--ocr-muted": t.mutedText,
    "--ocr-border": t.border,
    "--ocr-highlight": t.highlight,
    "--ocr-header-bg": t.headerBackground,
    "--ocr-header-text": t.headerText,
    "--ocr-user-bubble": t.userBubble,
    "--ocr-user-text": t.userText,
    "--ocr-radius": `${t.radius}px`,
    "--ocr-bubble-radius": `${t.bubbleRadius}px`,
    "--ocr-font": t.fontFamily,
    "--ocr-shadow": t.shadow,
    "--ocr-blur": `${t.backdropBlur}px`,
    "--ocr-launcher-bg": t.launcherBackground,
    "--ocr-launcher-text": t.launcherText,
    "--ocr-width": `${t.width}px`,
    "--ocr-height": `${t.height}px`,
  };
}

export function stripUndefined<T extends object>(o: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== "") (out as Record<string, unknown>)[k] = v;
  return out;
}
