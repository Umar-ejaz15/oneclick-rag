import type { CSSProperties, ReactNode } from "react";

/** Every visual token the widget reads. Each one becomes a CSS variable (--ocr-*) */
export type ThemeTokens = {
  colorScheme: "light" | "dark";
  /** Buttons, links, citation badges */
  primary: string;
  /** Text and icons placed on top of `primary` */
  primaryText: string;
  /** Chat window background */
  background: string;
  /** Inputs, suggestion chips, source cards */
  surface: string;
  text: string;
  mutedText: string;
  border: string;
  /** Marker colour used to highlight the passage an answer came from */
  highlight: string;
  headerBackground: string;
  headerText: string;
  userBubble: string;
  userText: string;
  /** Window corner radius in px */
  radius: number;
  /** Message bubble radius in px */
  bubbleRadius: number;
  /** `inherit` uses the host website's font */
  fontFamily: string;
  shadow: string;
  /** Frosted glass blur in px (0 = off) */
  backdropBlur: number;
  launcherBackground: string;
  launcherText: string;
  launcherShape: "circle" | "squircle" | "pill";
  /** Window size in px (floating mode) */
  width: number;
  height: number;
  /** Base text size in px */
  fontSize: number;
  /** Space between and inside messages */
  density: "compact" | "comfortable" | "spacious";
  /** solid = coloured bar, minimal = blends into the window */
  headerStyle: "solid" | "minimal";
  /** plain = assistant text sits on the background, bubbles = in a bubble like the visitor's */
  messageStyle: "plain" | "bubbles";
  /** Starter questions as a stacked list or as compact chips */
  suggestionStyle: "list" | "chips";
  inputStyle: "filled" | "outlined" | "underline";
  /** Icon on the chat button. "avatar" uses avatarUrl */
  launcherIcon: "chat" | "sparkle" | "help" | "headset" | "book" | "avatar";
  /** Chat button size in px */
  launcherSize: number;
  /** Distance from the screen edge in px (floating mode) */
  offsetX: number;
  offsetY: number;
  /** How the window opens */
  animation: "pop" | "slide" | "fade" | "none";
  /** Window border in px (0 = none) */
  borderWidth: number;
};

/** What to show around each answer. All on by default except timestamps */
export type MessageDisplay = {
  avatars: boolean;
  timestamps: boolean;
  feedback: boolean;
  copy: boolean;
  route: boolean;
  grounding: boolean;
};

export type ThemeName = "signal" | "cobalt" | "midnight" | "paper" | "glass" | "bloom" | "forest";

export type ChatSource = {
  id: string;
  index: number;
  title: string;
  url?: string | null;
  snippet: string;
  score?: number;
  sourceType?: string;
  /** Section path inside the document, e.g. "Shipping > Returns" */
  section?: string | null;
};

export type RetrievalStrategy = "smart" | "qa" | "full-context" | "tree" | "hybrid" | "vector" | "keyword" | "none";

export type RetrievalInfo = {
  strategy: RetrievalStrategy;
  /** Human readable, e.g. "Tree reasoning over 2 sections" */
  label: string;
  reason?: string;
};

export type ChatMessage = {
  id: string;
  /** "agent" is a person from your team replying from the dashboard Inbox */
  role: "user" | "assistant" | "agent" | "system";
  /** Name of the team member, for agent messages */
  author?: string;
  /** 0..1, share of the answer backed by its sources */
  grounding?: number | null;
  /** The answer couldn't be found: offer a person */
  offerHandoff?: boolean;
  content: string;
  sources?: ChatSource[];
  retrieval?: RetrievalInfo;
  status?: "searching" | "streaming" | "done" | "error";
  rating?: -1 | 0 | 1;
  createdAt: number;
};

export type ChatStatus = "idle" | "searching" | "streaming" | "error";

/** Settings the developer saved in the dashboard (Appearance page) */
export type WidgetConfig = {
  projectName: string;
  botName: string;
  avatarUrl?: string | null;
  welcomeTitle: string;
  welcomeMessage: string;
  suggestedQuestions: string[];
  placeholder: string;
  position: "bottom-right" | "bottom-left";
  theme: ThemeName;
  themeOverrides?: Partial<ThemeTokens>;
  colorScheme?: "light" | "dark" | "auto";
  showSources: boolean;
  allowUploads: boolean;
  showBranding: boolean;
  launcherLabel?: string | null;
  /** Contact form, set on the dashboard Settings page */
  leads?: LeadConfig | null;
  /** Shown when "Talk to a person" is on */
  handoff?: { label: string } | null;
} & BehaviorOptions;

/** Behaviour options. Set them on the Appearance page or as props; props win */
export type BehaviorOptions = {
  /** Line under the name in the header. Empty shows "Answers from <project>" */
  headerSubtitle?: string | null;
  /** Green "online" dot in the header */
  showStatusDot?: boolean;
  showTimestamps?: boolean;
  /** Assistant avatar beside each answer */
  showAvatars?: boolean;
  /** Thumbs up and down under answers */
  showFeedback?: boolean;
  /** Copy button under answers */
  showCopy?: boolean;
  /** Which retrieval line answered, e.g. "Tree reasoning over 2 sections" */
  showRoute?: boolean;
  /** "92% grounded" badge */
  showGrounding?: boolean;
  /** Small print above the input, e.g. "AI answers can be wrong" */
  disclaimer?: string | null;
  /** A speech bubble next to the closed chat button, e.g. "Questions about shipping?" */
  teaser?: string | null;
  /** Open the chat by itself after this many seconds, once per visit (0 = never) */
  autoOpenSeconds?: number;
  /** Hide the floating chat on phones */
  hideOnMobile?: boolean;
};

export type LeadConfig = { mode: "before" | "after" | "fallback"; title: string; description: string; askName: boolean; askPhone: boolean };
export type LeadInput = { name?: string; email: string; phone?: string; note?: string };
/** bot: AI answers. handoff: waiting for a person. human: a person is replying. resolved: closed by your team */
export type ConversationStatus = "bot" | "handoff" | "human" | "resolved";

export type Slot =
  | "root"
  | "launcher"
  | "panel"
  | "header"
  | "messages"
  | "welcome"
  | "suggestion"
  | "message"
  | "userMessage"
  | "assistantMessage"
  | "bubble"
  | "sources"
  | "sourceChip"
  | "composer"
  | "input"
  | "sendButton"
  | "footer"
  | "leadForm"
  | "handoffBar";

export type ChatController = {
  messages: ChatMessage[];
  status: ChatStatus;
  error: string | null;
  config: WidgetConfig | null;
  conversationId: string | null;
  sendMessage: (text: string) => Promise<void>;
  stop: () => void;
  reset: () => void;
  rate: (messageId: string, rating: -1 | 0 | 1) => Promise<void>;
  uploadFile: (file: File) => Promise<void>;
  isUploading: boolean;
  /** Who is answering this conversation */
  conversationStatus: ConversationStatus;
  /** Ask for a person (needs "Talk to a person" turned on in the dashboard) */
  requestHandoff: () => Promise<void>;
  /** Go back to the AI assistant while waiting */
  cancelHandoff: () => Promise<void>;
  /** True when the contact form should be shown */
  leadFormOpen: boolean;
  submitLead: (lead: LeadInput) => Promise<void>;
  dismissLead: () => void;
};

export type LauncherProps = { open: boolean; toggle: () => void; label?: string | null; className?: string };
export type HeaderProps = {
  title: string;
  subtitle: string;
  showStatusDot?: boolean;
  avatarUrl?: string | null;
  onClose?: () => void;
  onReset: () => void;
  /** Present when visitors can ask for a person */
  onHandoff?: () => void;
  handoffLabel?: string;
  className?: string;
};
export type WelcomeProps = { title: string; message: string; suggestions: string[]; onPick: (q: string) => void; avatarUrl?: string | null; suggestionStyle?: ThemeTokens["suggestionStyle"] };
export type MessageProps = {
  message: ChatMessage;
  isLast: boolean;
  showSources: boolean;
  avatarUrl?: string | null;
  onRate: (rating: -1 | 0 | 1) => void;
  /** Set when "Talk to a person" is available for this message */
  onHandoff?: () => void;
  handoffLabel?: string;
  /** What to show around the message */
  display?: Partial<MessageDisplay>;
};
export type ComposerProps = {
  placeholder: string;
  disabled: boolean;
  streaming: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  allowUploads: boolean;
  onUpload: (file: File) => void;
  isUploading: boolean;
};

export type LeadFormProps = {
  config: LeadConfig;
  onSubmit: (lead: LeadInput) => Promise<void>;
  onDismiss: () => void;
};

export type ChatComponents = {
  LeadForm?: (p: LeadFormProps) => ReactNode;
  Launcher?: (p: LauncherProps) => ReactNode;
  Header?: (p: HeaderProps) => ReactNode;
  Welcome?: (p: WelcomeProps) => ReactNode;
  Message?: (p: MessageProps) => ReactNode;
  Composer?: (p: ComposerProps) => ReactNode;
};

export type OneClickChatProps = {
  /** Public key from the dashboard Install page (starts with pk_) */
  apiKey: string;
  /** Where your OneClick RAG dashboard runs, e.g. http://localhost:3000 */
  baseUrl?: string;
  /** floating = launcher bubble + window, inline = fills its parent, fullscreen = covers the page */
  mode?: "floating" | "inline" | "fullscreen";
  /**
   * "dashboard" (default) uses the theme saved on the Appearance page.
   * A preset name forces that preset. An object is merged on top of the dashboard theme.
   */
  theme?: "dashboard" | ThemeName | Partial<ThemeTokens>;
  /** Extra token overrides applied last */
  themeOverrides?: Partial<ThemeTokens>;
  colorScheme?: "light" | "dark" | "auto";
  botName?: string;
  avatarUrl?: string;
  welcomeTitle?: string;
  welcomeMessage?: string;
  suggestedQuestions?: string[];
  placeholder?: string;
  position?: "bottom-right" | "bottom-left";
  launcherLabel?: string;
  showSources?: boolean;
  allowUploads?: boolean;
  showBranding?: boolean;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Skip all built-in CSS. Style everything yourself with `classNames` */
  unstyled?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Add your own classes (Tailwind works) to any part */
  classNames?: Partial<Record<Slot, string>>;
  /** Replace any part with your own component */
  components?: ChatComponents;
  /** Sent with every message, visible in the dashboard conversation view */
  metadata?: Record<string, unknown>;
  /** Keep the conversation after a page reload (default true) */
  persist?: boolean;
  onMessage?: (message: ChatMessage) => void;
  onError?: (error: string) => void;
} & BehaviorOptions;
