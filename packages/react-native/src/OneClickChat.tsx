import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { themes, toDark, useOneClickChat } from "@oneclick-rag/react/core";
import type { ChatMessage, ChatSource, ChatStorage, ThemeName, ThemeTokens, Transport } from "@oneclick-rag/react/core";

export type OneClickChatProps = {
  /** Public key from the dashboard Install page (pk_...) */
  apiKey: string;
  /** Your OneClick RAG address, e.g. https://oneclick-rag.vercel.app. Required in apps: there is no page origin to fall back on */
  baseUrl: string;
  /** inline fills its parent (a whole screen or a tab). floating shows a chat button that opens a full-screen sheet */
  mode?: "inline" | "floating";
  /** "dashboard" (default) uses the theme set on the Appearance page */
  theme?: "dashboard" | ThemeName | Partial<ThemeTokens>;
  colorScheme?: "light" | "dark" | "auto";
  botName?: string;
  welcomeTitle?: string;
  welcomeMessage?: string;
  suggestedQuestions?: string[];
  placeholder?: string;
  showSources?: boolean;
  showBranding?: boolean;
  /** Keep the conversation between app launches. Pass AsyncStorage from @react-native-async-storage/async-storage */
  storage?: ChatStorage;
  persist?: boolean;
  metadata?: Record<string, unknown>;
  transport?: Transport;
  onMessage?: (message: ChatMessage) => void;
  onError?: (error: string) => void;
  /** floating mode: open on first render */
  defaultOpen?: boolean;
  style?: StyleProp<ViewStyle>;
};

const memory = new Map<string, string>();
/** Fallback when no storage is passed: lasts while the app is running */
const memoryStorage: ChatStorage = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
};

export function OneClickChat(props: OneClickChatProps) {
  const { mode = "inline", defaultOpen = false } = props;
  const [open, setOpen] = useState(defaultOpen);
  if (mode === "inline") return <ChatPanel {...props} />;
  return (
    <>
      <LauncherButton onPress={() => setOpen(true)} apiKey={props.apiKey} baseUrl={props.baseUrl} />
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <ChatPanel {...props} onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function LauncherButton({ onPress }: { onPress: () => void; apiKey: string; baseUrl: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open chat"
      onPress={onPress}
      style={({ pressed }) => [s.launcher, { opacity: pressed ? 0.85 : 1 }]}
    >
      <Text style={s.launcherIcon}>💬</Text>
    </Pressable>
  );
}

function useTokens(props: OneClickChatProps, cfgTheme?: ThemeName, cfgOverrides?: Partial<ThemeTokens>, cfgScheme?: string) {
  const system = useColorScheme();
  return useMemo(() => {
    const { theme = "dashboard" } = props;
    let t: ThemeTokens;
    if (typeof theme === "string" && theme !== "dashboard") t = themes[theme] ?? themes.signal;
    else {
      t = { ...(themes[cfgTheme ?? "signal"] ?? themes.signal), ...clean(cfgOverrides ?? {}) };
      if (typeof theme === "object") t = { ...t, ...clean(theme) };
    }
    const scheme = props.colorScheme ?? cfgScheme ?? "light";
    if (scheme === "dark" || (scheme === "auto" && system === "dark")) t = toDark(t);
    return t;
  }, [props.theme, props.colorScheme, cfgTheme, cfgOverrides, cfgScheme, system]);
}

function clean<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "")) as Partial<T>;
}

function ChatPanel(props: OneClickChatProps & { onClose?: () => void }) {
  const chat = useOneClickChat({
    apiKey: props.apiKey,
    baseUrl: props.baseUrl,
    persist: props.persist ?? true,
    storage: props.storage ?? memoryStorage,
    metadata: { platform: Platform.OS, ...props.metadata },
    transport: props.transport ?? "auto",
    onMessage: props.onMessage,
    onError: props.onError,
  });
  const cfg = chat.config;
  const t = useTokens(props, cfg?.theme, cfg?.themeOverrides, cfg?.colorScheme);
  const [text, setText] = useState("");
  const list = useRef<FlatList<ChatMessage>>(null);

  const botName = props.botName ?? cfg?.botName ?? "Assistant";
  const welcomeTitle = props.welcomeTitle ?? cfg?.welcomeTitle ?? `Hi, I'm ${botName}`;
  const welcomeMessage = props.welcomeMessage ?? cfg?.welcomeMessage ?? "Ask me anything.";
  const suggestions = props.suggestedQuestions ?? cfg?.suggestedQuestions ?? [];
  const placeholder = props.placeholder ?? cfg?.placeholder ?? "Ask a question…";
  const showSources = props.showSources ?? cfg?.showSources ?? true;
  const showBranding = props.showBranding ?? cfg?.showBranding ?? true;
  const busy = chat.status === "searching" || chat.status === "streaming";

  useEffect(() => {
    if (chat.messages.length) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
  }, [chat.messages]);

  const send = (q?: string) => {
    const msg = (q ?? text).trim();
    if (!msg || busy) return;
    setText("");
    void chat.sendMessage(msg);
  };

  const c = colors(t);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={[s.root, { backgroundColor: t.background }, props.style]}>
      <View style={[s.header, { backgroundColor: t.headerStyle === "minimal" ? t.background : t.headerBackground, borderBottomColor: t.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: t.headerStyle === "minimal" ? t.text : t.headerText }]} numberOfLines={1}>{botName}</Text>
          {cfg?.projectName ? (
            <Text style={[s.headerSub, { color: t.headerStyle === "minimal" ? t.mutedText : t.headerText, opacity: 0.8 }]} numberOfLines={1}>
              Answers from {cfg.projectName}
            </Text>
          ) : null}
        </View>
        {chat.messages.length > 0 && <HeaderButton label="New chat" glyph="↺" color={t.headerStyle === "minimal" ? t.text : t.headerText} onPress={chat.reset} />}
        {props.onClose && <HeaderButton label="Close chat" glyph="✕" color={t.headerStyle === "minimal" ? t.text : t.headerText} onPress={props.onClose} />}
      </View>

      {chat.conversationStatus === "handoff" || chat.conversationStatus === "human" ? (
        <View style={[s.banner, { backgroundColor: t.surface, borderBottomColor: t.border }]}>
          <Text style={{ color: t.text, fontSize: 13 }}>
            {chat.conversationStatus === "human" ? "You're talking to a person from the team." : "A person from the team will reply here."}
          </Text>
        </View>
      ) : null}

      <FlatList
        ref={list}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, flexGrow: 1 }}
        data={chat.messages}
        keyExtractor={(m) => m.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={{ flex: 1, justifyContent: "flex-end", gap: 10 }}>
            <Text style={[s.welcomeTitle, { color: t.text }]}>{welcomeTitle}</Text>
            <Text style={{ color: t.mutedText, fontSize: 15, lineHeight: 21 }}>{welcomeMessage}</Text>
            <View style={{ gap: 8, marginTop: 6 }}>
              {suggestions.slice(0, 4).map((q) => (
                <Pressable key={q} onPress={() => send(q)} style={({ pressed }) => [s.suggestion, { backgroundColor: t.surface, borderColor: t.border, opacity: pressed ? 0.7 : 1 }]}>
                  <Text style={{ color: t.text, fontSize: 14, flex: 1 }}>{q}</Text>
                  <Text style={{ color: t.mutedText }}>→</Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <Message m={item} t={t} c={c} showSources={showSources} onRate={(r) => void chat.rate(item.id, r)}
            onHandoff={cfg?.handoff ? () => void chat.requestHandoff() : undefined} handoffLabel={cfg?.handoff?.label} />
        )}
      />

      {chat.leadFormOpen && <LeadForm t={t} onSubmit={(l) => chat.submitLead(l)} onSkip={chat.dismissLead} />}
      {chat.error ? <Text style={[s.error, { color: "#B23A2E" }]}>{chat.error}</Text> : null}

      <View style={[s.composer, { borderTopColor: t.border, backgroundColor: t.background }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={t.mutedText}
          multiline
          onSubmitEditing={() => send()}
          submitBehavior="blurAndSubmit"
          returnKeyType="send"
          accessibilityLabel="Message"
          style={[s.input, { color: t.text, backgroundColor: t.inputStyle === "filled" ? t.surface : t.background, borderColor: t.border }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={busy ? "Stop" : "Send"}
          onPress={busy ? chat.stop : () => send()}
          disabled={!busy && !text.trim()}
          style={[s.send, { backgroundColor: t.primary, opacity: !busy && !text.trim() ? 0.4 : 1 }]}
        >
          <Text style={{ color: t.primaryText, fontSize: 18, fontWeight: "700" }}>{busy ? "■" : "↑"}</Text>
        </Pressable>
      </View>
      {showBranding && <Text style={[s.brand, { color: t.mutedText }]}>Powered by OneClick RAG</Text>}
    </KeyboardAvoidingView>
  );
}

function HeaderButton({ label, glyph, color, onPress }: { label: string; glyph: string; color: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={10} style={{ paddingHorizontal: 8, paddingVertical: 4 }}>
      <Text style={{ color, fontSize: 18 }}>{glyph}</Text>
    </Pressable>
  );
}

type Colors = ReturnType<typeof colors>;
function colors(t: ThemeTokens) {
  return { badgeBg: t.primary, badgeText: t.primaryText, good: "#1F8A5B" };
}

function Message({ m, t, c, showSources, onRate, onHandoff, handoffLabel }: {
  m: ChatMessage; t: ThemeTokens; c: Colors; showSources: boolean; onRate: (r: -1 | 1) => void; onHandoff?: () => void; handoffLabel?: string;
}) {
  const [openSource, setOpenSource] = useState<string | null>(null);
  if (m.role === "user") {
    return (
      <View style={[s.userBubble, { backgroundColor: t.userBubble, borderRadius: Math.min(t.bubbleRadius, 20) }]}>
        <Text style={{ color: t.userText, fontSize: 15, lineHeight: 21 }}>{m.content}</Text>
      </View>
    );
  }
  if (m.role === "system") return <Text style={{ color: t.mutedText, fontSize: 12, textAlign: "center" }}>{m.content}</Text>;
  const searching = m.status === "searching" && !m.content;
  const sources = m.sources ?? [];
  return (
    <View style={{ gap: 8, maxWidth: "100%" }}>
      {m.role === "agent" && <Text style={{ color: t.mutedText, fontSize: 12, fontWeight: "600" }}>{m.author || "Team"}</Text>}
      {searching ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ActivityIndicator size="small" color={t.mutedText} />
          <Text style={{ color: t.mutedText, fontSize: 14 }}>Searching…</Text>
        </View>
      ) : (
        <RichText text={m.content} t={t} c={c} />
      )}
      {m.status === "done" && m.role === "assistant" && (m.retrieval || m.grounding != null) ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {m.retrieval?.label ? <Chip text={m.retrieval.label} t={t} /> : null}
          {m.grounding != null ? <Chip text={`${Math.round(m.grounding * 100)}% grounded`} t={t} color={c.good} /> : null}
        </View>
      ) : null}
      {showSources && sources.length > 0 && m.status !== "searching" ? (
        <View style={{ gap: 6 }}>
          {sources.map((src) => (
            <SourceRow key={src.id} src={src} t={t} c={c} open={openSource === src.id} onToggle={() => setOpenSource(openSource === src.id ? null : src.id)} />
          ))}
        </View>
      ) : null}
      {m.offerHandoff && onHandoff ? (
        <Pressable onPress={onHandoff} style={[s.handoffBtn, { borderColor: t.border }]}>
          <Text style={{ color: t.text, fontWeight: "600" }}>{handoffLabel || "Talk to a person"}</Text>
        </Pressable>
      ) : null}
      {m.status === "done" && m.role === "assistant" ? (
        <View style={{ flexDirection: "row", gap: 14 }}>
          <Pressable accessibilityLabel="Helpful" onPress={() => onRate(1)} hitSlop={8}><Text style={{ opacity: m.rating === 1 ? 1 : 0.45 }}>👍</Text></Pressable>
          <Pressable accessibilityLabel="Not helpful" onPress={() => onRate(-1)} hitSlop={8}><Text style={{ opacity: m.rating === -1 ? 1 : 0.45 }}>👎</Text></Pressable>
        </View>
      ) : null}
    </View>
  );
}

function SourceRow({ src, t, c, open, onToggle }: { src: ChatSource; t: ThemeTokens; c: Colors; open: boolean; onToggle: () => void }) {
  return (
    <Pressable onPress={onToggle} style={[s.source, { backgroundColor: t.surface, borderColor: t.border }]} accessibilityRole="button" accessibilityLabel={`Source ${src.index}: ${src.title}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Badge n={src.index} c={c} />
        <Text style={{ color: t.text, fontSize: 13, fontWeight: "600", flex: 1 }} numberOfLines={1}>
          {src.title}{src.section ? ` › ${src.section}` : ""}
        </Text>
      </View>
      {open ? (
        <View style={{ marginTop: 8, gap: 6 }}>
          <Text style={{ color: t.text, fontSize: 13, lineHeight: 19, backgroundColor: t.highlight + "55" }}>{cleanSnippet(src.snippet)}</Text>
          {src.url ? (
            <Text style={{ color: t.primary === t.background ? t.text : t.text, textDecorationLine: "underline", fontSize: 13 }} onPress={() => void Linking.openURL(src.url!)}>
              Open source
            </Text>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

/** Passages are stored as Markdown: drop heading marks and emphasis so they read as plain text */
function cleanSnippet(t: string) {
  return t.replace(/(^|\s)#{1,6}\s+/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\s{2,}/g, " ").trim();
}

function Badge({ n, c }: { n: number | string; c: Colors }) {
  return (
    <View style={[s.badge, { backgroundColor: c.badgeBg }]}>
      <Text style={{ color: c.badgeText, fontSize: 10, fontWeight: "700" }}>{n}</Text>
    </View>
  );
}

function Chip({ text, t, color }: { text: string; t: ThemeTokens; color?: string }) {
  return (
    <View style={[s.chip, { borderColor: color ?? t.border }]}>
      <Text style={{ color: color ?? t.mutedText, fontSize: 11, fontWeight: "600" }}>{text}</Text>
    </View>
  );
}

/** Light Markdown: paragraphs, bullet lines, **bold**, [links](url) and [1] citation badges */
function RichText({ text, t, c }: { text: string; t: ThemeTokens; c: Colors }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/);
  return (
    <View style={{ gap: 8 }}>
      {blocks.map((block, bi) => (
        <View key={bi} style={{ gap: 4 }}>
          {block.split("\n").map((line, li) => {
            const bullet = /^\s*[-*•]\s+/.test(line);
            const heading = /^#{1,4}\s+/.test(line);
            const body = line.replace(/^\s*[-*•]\s+/, "").replace(/^#{1,4}\s+/, "");
            return (
              <View key={li} style={{ flexDirection: "row", gap: 6 }}>
                {bullet ? <Text style={{ color: t.text, fontSize: 15, lineHeight: 22 }}>•</Text> : null}
                <Text style={{ color: t.text, fontSize: 15, lineHeight: 22, flex: 1, fontWeight: heading ? "700" : "400" }}>{inline(body, t, c)}</Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function inline(line: string, t: ThemeTokens, c: Colors): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*)|(\[[^\]]+\]\([^)]+\))|(\[\d+\])/g;
  let last = 0;
  let k = 0;
  for (const m of line.matchAll(re)) {
    if (m.index! > last) out.push(line.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("**")) out.push(<Text key={k++} style={{ fontWeight: "700" }}>{tok.slice(2, -2)}</Text>);
    else if (/^\[\d+\]$/.test(tok))
      out.push(<Text key={k++} style={{ color: c.badgeText, backgroundColor: c.badgeBg, fontSize: 11, fontWeight: "700" }}>{` ${tok.slice(1, -1)} `}</Text>);
    else {
      const [, label, url] = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/)!;
      out.push(<Text key={k++} style={{ textDecorationLine: "underline", color: t.text }} onPress={() => void Linking.openURL(url)}>{label}</Text>);
    }
    last = m.index! + tok.length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

function LeadForm({ t, onSubmit, onSkip }: { t: ThemeTokens; onSubmit: (l: { name?: string; email: string }) => Promise<void>; onSkip: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const ok = /.+@.+\..+/.test(email);
  return (
    <View style={[s.lead, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Text style={{ color: t.text, fontWeight: "700", fontSize: 15 }}>Leave your details and the team will get back to you</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={t.mutedText} style={[s.leadInput, { color: t.text, borderColor: t.border, backgroundColor: t.background }]} />
      <TextInput value={email} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoCapitalize="none" placeholderTextColor={t.mutedText} style={[s.leadInput, { color: t.text, borderColor: t.border, backgroundColor: t.background }]} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable disabled={!ok || sending} onPress={async () => { setSending(true); await onSubmit({ name: name || undefined, email }).finally(() => setSending(false)); }}
          style={[s.leadBtn, { backgroundColor: t.primary, opacity: ok ? 1 : 0.4 }]}>
          <Text style={{ color: t.primaryText, fontWeight: "700" }}>{sending ? "Sending…" : "Send"}</Text>
        </Pressable>
        <Pressable onPress={onSkip} style={s.leadBtn}><Text style={{ color: t.mutedText }}>No thanks</Text></Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 4 },
  headerTitle: { fontSize: 16, fontWeight: "700" },
  headerSub: { fontSize: 12, marginTop: 1 },
  banner: { paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  welcomeTitle: { fontSize: 22, fontWeight: "700" },
  suggestion: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  userBubble: { alignSelf: "flex-end", maxWidth: "85%", paddingHorizontal: 14, paddingVertical: 10 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  source: { borderWidth: 1, borderRadius: 10, padding: 10 },
  badge: { minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  handoffBtn: { alignSelf: "flex-start", borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  error: { paddingHorizontal: 16, paddingBottom: 6, fontSize: 13 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 12, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, fontSize: 15 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  brand: { textAlign: "center", fontSize: 11, paddingBottom: 8 },
  launcher: { position: "absolute", right: 20, bottom: 28, width: 58, height: 58, borderRadius: 29, backgroundColor: "#FFC72C", alignItems: "center", justifyContent: "center", elevation: 6, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  launcherIcon: { fontSize: 24 },
  lead: { marginHorizontal: 12, marginBottom: 8, padding: 14, borderRadius: 12, borderWidth: 1, gap: 8 },
  leadInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  leadBtn: { borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, alignItems: "center", justifyContent: "center" },
});
