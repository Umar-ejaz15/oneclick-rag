import {
  useCallback,
  useEffect,
  useId,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ArrowIcon,
  BookIcon,
  ChatIcon,
  CheckIcon,
  ChevronDownIcon,
  ClipIcon,
  CloseIcon,
  CopyIcon,
  ExternalIcon,
  HeadsetIcon,
  HelpIcon,
  PersonIcon,
  SparkleIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  SendIcon,
  StopIcon,
  ThumbDownIcon,
  ThumbUpIcon,
  TreeIcon,
} from "./icons";
import { Markdown, splitHighlight } from "./markdown";
import { baseCss } from "./styles";
import { stripUndefined, themes, themeToCssVars, toDark } from "./themes";
import type {
  ChatSource,
  ComposerProps,
  HeaderProps,
  LauncherProps,
  LeadFormProps,
  MessageDisplay,
  MessageProps,
  OneClickChatProps,
  RetrievalInfo,
  Slot,
  ThemeTokens,
  WelcomeProps,
} from "./types";
import { useOneClickChat } from "./useOneClickChat";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const STYLE_ID = "oneclick-rag-styles";

function injectBaseCss() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const el = document.createElement("style");
  el.id = STYLE_ID;
  el.textContent = baseCss;
  document.head.prepend(el);
}

function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

function usePrefersDark() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setDark(mq.matches);
    const fn = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener?.("change", fn);
    return () => mq.removeEventListener?.("change", fn);
  }, []);
  return dark;
}

/** Drop-in chat window. Floating bubble by default; also works inline or full screen */
export function OneClickChat(props: OneClickChatProps) {
  const {
    apiKey,
    baseUrl,
    mode = "floating",
    theme = "dashboard",
    themeOverrides,
    unstyled = false,
    className,
    style,
    classNames = {},
    components = {},
    defaultOpen = false,
    persist = true,
  } = props;

  const chat = useOneClickChat({
    apiKey,
    baseUrl,
    persist,
    metadata: props.metadata,
    onMessage: props.onMessage,
    onError: props.onError,
  });
  const cfg = chat.config;
  const prefersDark = usePrefersDark();

  useInsertionEffect(() => {
    if (!unstyled) injectBaseCss();
  }, [unstyled]);

  const tokens: ThemeTokens = useMemo(() => {
    let t: ThemeTokens;
    if (typeof theme === "string" && theme !== "dashboard") t = themes[theme] ?? themes.signal;
    else {
      t = { ...(themes[cfg?.theme ?? "signal"] ?? themes.signal), ...stripUndefined(cfg?.themeOverrides ?? {}) };
      if (typeof theme === "object") t = { ...t, ...stripUndefined(theme) };
    }
    if (themeOverrides) t = { ...t, ...stripUndefined(themeOverrides) };
    const scheme = props.colorScheme ?? cfg?.colorScheme ?? "light";
    if (scheme === "dark" || (scheme === "auto" && prefersDark)) t = toDark(t);
    return t;
  }, [theme, themeOverrides, cfg, props.colorScheme, prefersDark]);

  const rawId = useId();
  const instance = "ocr" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const varsCss = useMemo(() => {
    const vars = Object.entries(themeToCssVars(tokens))
      .map(([k, v]) => `${k}:${v}`)
      .join(";");
    // :where() keeps specificity at zero, so a developer's own CSS always wins
    return `:where([data-ocr-instance="${instance}"]){${vars}}`;
  }, [tokens, instance]);

  const botName = props.botName ?? cfg?.botName ?? "Assistant";
  const avatarUrl = props.avatarUrl ?? cfg?.avatarUrl ?? null;
  const welcomeTitle = props.welcomeTitle ?? cfg?.welcomeTitle ?? `Hi, I'm ${botName}`;
  const welcomeMessage = props.welcomeMessage ?? cfg?.welcomeMessage ?? "Ask me anything about this site.";
  const suggestions = props.suggestedQuestions ?? cfg?.suggestedQuestions ?? [];
  const placeholder = props.placeholder ?? cfg?.placeholder ?? "Ask a question…";
  const position = props.position ?? cfg?.position ?? "bottom-right";
  const showSources = props.showSources ?? cfg?.showSources ?? true;
  const allowUploads = props.allowUploads ?? cfg?.allowUploads ?? false;
  const showBranding = props.showBranding ?? cfg?.showBranding ?? true;
  const launcherLabel = props.launcherLabel ?? cfg?.launcherLabel ?? (tokens.launcherShape === "pill" ? "Ask us" : null);
  // Behaviour: a prop wins, then the dashboard, then the default
  const pick = <K extends keyof NonNullable<typeof cfg>>(k: K, fallback: NonNullable<NonNullable<typeof cfg>[K]>) =>
    (props as Record<string, unknown>)[k as string] ?? cfg?.[k] ?? fallback;
  const display: MessageDisplay = {
    avatars: pick("showAvatars", true) as boolean,
    timestamps: pick("showTimestamps", false) as boolean,
    feedback: pick("showFeedback", true) as boolean,
    copy: pick("showCopy", true) as boolean,
    route: pick("showRoute", true) as boolean,
    grounding: pick("showGrounding", true) as boolean,
  };
  const showStatusDot = pick("showStatusDot", true) as boolean;
  const customSubtitle = (pick("headerSubtitle", "") as string).trim();
  const disclaimer = (pick("disclaimer", "") as string).trim();
  const teaser = (pick("teaser", "") as string).trim();
  const autoOpenSeconds = Number(pick("autoOpenSeconds", 0)) || 0;
  const hideOnMobile = pick("hideOnMobile", false) as boolean;

  const [openState, setOpenState] = useState(defaultOpen);
  const open = mode !== "floating" ? true : (props.open ?? openState);
  const setOpen = useCallback(
    (v: boolean) => {
      setOpenState(v);
      props.onOpenChange?.(v);
    },
    [props.onOpenChange],
  );

  // Teaser bubble and auto-open happen once per visit, never after the visitor has opened or closed the chat
  const seenKey = `ocr:seen:${apiKey}`;
  const [teaserHidden, setTeaserHidden] = useState(true);
  useEffect(() => {
    if (mode !== "floating") return;
    let seen = false;
    try {
      // Without persistence (previews, demos) the teaser is never remembered
      seen = persist && sessionStorage.getItem(seenKey) === "1";
    } catch {
      /* storage blocked */
    }
    if (seen) return;
    setTeaserHidden(false);
    if (!autoOpenSeconds || props.open !== undefined) return;
    const t = setTimeout(() => setOpen(true), autoOpenSeconds * 1000);
    return () => clearTimeout(t);
  }, [mode, seenKey, autoOpenSeconds, props.open, setOpen, persist]);
  useEffect(() => {
    if (!open) {
      if (!persist) setTeaserHidden(false);
      return;
    }
    setTeaserHidden(true);
    if (!persist) return;
    try {
      sessionStorage.setItem(seenKey, "1");
    } catch {
      /* storage blocked */
    }
  }, [open, seenKey, persist]);
  const dismissTeaser = () => {
    setTeaserHidden(true);
    try {
      sessionStorage.setItem(seenKey, "1");
    } catch {
      /* storage blocked */
    }
  };

  useEffect(() => {
    if (!open || mode !== "floating") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, mode, setOpen]);

  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const onScroll = () => {
    const el = listRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };
  useIsoLayoutEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [chat.messages, open]);

  const slot = (s: Slot) => classNames[s];
  const Header = components.Header ?? DefaultHeader;
  const Welcome = components.Welcome ?? DefaultWelcome;
  const Message = components.Message ?? DefaultMessage;
  const Composer = components.Composer ?? DefaultComposer;
  const LeadForm = components.LeadForm ?? DefaultLeadForm;
  const handoffLabel = cfg?.handoff?.label ?? "Talk to a person";
  const canHandoff = !!cfg?.handoff && chat.conversationStatus !== "handoff" && chat.conversationStatus !== "human";
  const leadBlocking = chat.leadFormOpen && cfg?.leads?.mode === "before";
  const busy = chat.status === "searching" || chat.status === "streaming";
  const last = chat.messages[chat.messages.length - 1];
  const lastAssistant = [...chat.messages].reverse().find((m) => m.role === "assistant");
  const subtitle = !cfg
    ? "Connecting…"
    : chat.conversationStatus === "human"
      ? "You're chatting with the team"
      : chat.conversationStatus === "handoff"
        ? "Waiting for a person"
        : customSubtitle || `Answers from ${cfg.projectName}`;

  return (
    <div
      className={cx("ocr-root", !unstyled && `ocr-${mode}`, className, slot("root"))}
      data-ocr-instance={instance}
      data-position={position}
      data-open={open}
      data-scheme={tokens.colorScheme}
      data-density={tokens.density}
      data-header={tokens.headerStyle}
      data-messages={tokens.messageStyle}
      data-suggestions={tokens.suggestionStyle}
      data-input={tokens.inputStyle}
      data-anim={tokens.animation}
      data-avatars={display.avatars}
      data-hide-mobile={hideOnMobile || undefined}
      style={style as CSSProperties}
    >
      <style>{varsCss}</style>
      {open && (
        <div
          className={cx("ocr-panel", slot("panel"))}
          role={mode === "floating" ? "dialog" : "region"}
          aria-label={`${botName} chat`}
        >
          <Header
            title={botName}
            subtitle={subtitle}
            showStatusDot={showStatusDot}
            avatarUrl={avatarUrl}
            onClose={mode === "floating" ? () => setOpen(false) : undefined}
            onReset={chat.reset}
            onHandoff={canHandoff && chat.messages.length > 0 ? chat.requestHandoff : undefined}
            handoffLabel={handoffLabel}
            className={slot("header")}
          />
          <div className={cx("ocr-messages", slot("messages"))} ref={listRef} onScroll={onScroll} aria-live="polite">
            {chat.messages.length === 0 ? (
              <Welcome
                title={welcomeTitle}
                message={welcomeMessage}
                suggestions={leadBlocking ? [] : suggestions}
                onPick={(q) => chat.sendMessage(q)}
                avatarUrl={avatarUrl}
                suggestionStyle={tokens.suggestionStyle}
              />
            ) : (
              chat.messages.map((m) =>
                m.role === "system" ? (
                  <div key={m.id} className="ocr-notice">
                    {m.content}
                  </div>
                ) : (
                  <div
                    key={m.id}
                    className={cx(slot("message"), m.role === "user" ? slot("userMessage") : slot("assistantMessage"))}
                  >
                    <Message
                      message={m}
                      isLast={m === last}
                      showSources={showSources}
                      avatarUrl={avatarUrl}
                      onRate={(r) => chat.rate(m.id, r)}
                      onHandoff={canHandoff && m.offerHandoff && m === lastAssistant ? chat.requestHandoff : undefined}
                      handoffLabel={handoffLabel}
                      display={display}
                    />
                  </div>
                ),
              )
            )}
            {chat.leadFormOpen && cfg?.leads && (
              <div className={slot("leadForm")}>
                <LeadForm config={cfg.leads} onSubmit={chat.submitLead} onDismiss={chat.dismissLead} />
              </div>
            )}
          </div>
          {(chat.conversationStatus === "handoff" || chat.conversationStatus === "human") && (
            <div className={cx("ocr-handoff-bar", slot("handoffBar"))} role="status">
              <span className="ocr-handoff-dot" data-live={chat.conversationStatus === "human"} />
              <span>{chat.conversationStatus === "human" ? "A person from the team is replying" : "Waiting for someone from the team"}</span>
              {chat.conversationStatus === "handoff" && (
                <button type="button" onClick={chat.cancelHandoff}>
                  Back to the assistant
                </button>
              )}
            </div>
          )}
          {chat.error && chat.status !== "error" && !chat.messages.length && <div className="ocr-error">{chat.error}</div>}
          <div className={slot("composer")}>
            <Composer
              placeholder={leadBlocking ? "Fill in the form above to start" : chat.conversationStatus === "human" ? "Reply to the team…" : placeholder}
              disabled={!cfg || leadBlocking}
              streaming={busy}
              onSend={(t) => {
                stick.current = true;
                chat.sendMessage(t);
              }}
              onStop={chat.stop}
              allowUploads={allowUploads}
              onUpload={chat.uploadFile}
              isUploading={chat.isUploading}
            />
          </div>
          {disclaimer && <div className="ocr-disclaimer">{disclaimer}</div>}
          {showBranding && (
            <div className={cx("ocr-footer", slot("footer"))}>
              Powered by <a href="https://github.com/" target="_blank" rel="noopener noreferrer">OneClick RAG</a>
            </div>
          )}
        </div>
      )}
      {mode === "floating" && !open && teaser && !teaserHidden && (
        <div className="ocr-teaser" role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpen(true)}>
          <span>{teaser}</span>
          <button
            type="button"
            className="ocr-teaser-close"
            aria-label="Dismiss"
            onClick={(e) => {
              e.stopPropagation();
              dismissTeaser();
            }}
          >
            <CloseIcon />
          </button>
        </div>
      )}
      {mode === "floating" &&
        (components.Launcher ? (
          <components.Launcher open={open} toggle={() => setOpen(!open)} label={launcherLabel} className={slot("launcher")} />
        ) : (
          <DefaultLauncher
            open={open}
            toggle={() => setOpen(!open)}
            label={launcherLabel}
            className={slot("launcher")}
            shape={tokens.launcherShape}
            icon={tokens.launcherIcon}
            avatarUrl={avatarUrl}
            botName={botName}
          />
        ))}
    </div>
  );
}

const LAUNCHER_ICONS = { chat: ChatIcon, sparkle: SparkleIcon, help: HelpIcon, headset: HeadsetIcon, book: BookIcon };

function DefaultLauncher({
  open,
  toggle,
  label,
  className,
  shape,
  icon = "chat",
  avatarUrl,
  botName,
}: LauncherProps & { shape: ThemeTokens["launcherShape"]; icon?: ThemeTokens["launcherIcon"]; avatarUrl?: string | null; botName: string }) {
  const useAvatar = icon === "avatar" && !!avatarUrl && !open;
  const Icon = LAUNCHER_ICONS[icon === "avatar" ? "chat" : icon] ?? ChatIcon;
  return (
    <button
      type="button"
      className={cx("ocr-launcher", className)}
      data-shape={shape}
      data-icon={useAvatar ? "avatar" : icon}
      data-open={open}
      onClick={toggle}
      aria-label={open ? "Close chat" : `Open chat with ${botName}`}
      aria-expanded={open}
    >
      {open ? <ChevronDownIcon /> : useAvatar ? <img src={avatarUrl!} alt="" /> : <Icon />}
      {!open && label && shape === "pill" ? <span>{label}</span> : null}
    </button>
  );
}

function Avatar({ url, small }: { url?: string | null; small?: boolean }) {
  return (
    <div className={cx("ocr-avatar", small && "ocr-avatar-sm")} aria-hidden="true">
      {url ? <img src={url} alt="" /> : <ChatIcon />}
    </div>
  );
}

function DefaultHeader({ title, subtitle, showStatusDot = true, avatarUrl, onClose, onReset, onHandoff, handoffLabel, className }: HeaderProps) {
  return (
    <div className={cx("ocr-header", className)}>
      <Avatar url={avatarUrl} />
      <div className="ocr-header-text">
        <div className="ocr-title">{title}</div>
        <div className="ocr-subtitle">
          {showStatusDot && <span className="ocr-dot" />}
          {subtitle}
        </div>
      </div>
      {onHandoff && (
        <button type="button" className="ocr-icon-btn" onClick={onHandoff} aria-label={handoffLabel} title={handoffLabel}>
          <PersonIcon />
        </button>
      )}
      <button type="button" className="ocr-icon-btn" onClick={onReset} aria-label="Start a new conversation" title="New conversation">
        <RefreshIcon />
      </button>
      {onClose && (
        <button type="button" className="ocr-icon-btn" onClick={onClose} aria-label="Close chat">
          <CloseIcon />
        </button>
      )}
    </div>
  );
}

function DefaultWelcome({ title, message, suggestions, onPick, avatarUrl, suggestionStyle }: WelcomeProps) {
  return (
    <div className="ocr-welcome">
      {avatarUrl && <Avatar url={avatarUrl} />}
      <div className="ocr-welcome-title">{title}</div>
      <p className="ocr-welcome-msg">{message}</p>
      {suggestions.length > 0 && (
        <div className="ocr-suggestions" data-style={suggestionStyle}>
          {suggestions.map((q) => (
            <button type="button" key={q} className="ocr-suggestion" onClick={() => onPick(q)}>
              <span>{q}</span>
              <ArrowIcon />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const strategyIcon = (s?: RetrievalInfo["strategy"]) =>
  s === "tree" ? <TreeIcon /> : s === "full-context" ? <BookIcon /> : s === "qa" ? <CheckIcon /> : <SearchIcon />;

function Grounding({ value }: { value?: number | null }) {
  if (value === null || value === undefined) return null;
  const pct = Math.round(value * 100);
  const level = pct >= 80 ? "high" : pct >= 50 ? "mid" : "low";
  return (
    <span className="ocr-grounded" data-level={level} title="How much of this answer is backed by the sources it cites">
      <ShieldIcon />
      {pct}% grounded
    </span>
  );
}

const timeOf = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export function DefaultMessage({ message: m, showSources, avatarUrl, onRate, onHandoff, handoffLabel, display = {} }: MessageProps) {
  const [active, setActive] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const show = { avatars: true, timestamps: false, feedback: true, copy: true, route: true, grounding: true, ...display };
  const time = show.timestamps && m.createdAt ? <time className="ocr-time" dateTime={new Date(m.createdAt).toISOString()}>{timeOf(m.createdAt)}</time> : null;
  if (m.role === "user") {
    return (
      <div className="ocr-row ocr-row-user">
        <div className="ocr-user-col">
          <div className="ocr-bubble-user">{m.content}</div>
          {time}
        </div>
      </div>
    );
  }
  if (m.role === "agent") {
    return (
      <div className="ocr-row ocr-row-agent">
        <div className="ocr-avatar ocr-avatar-sm ocr-avatar-agent" aria-hidden="true">
          <PersonIcon />
        </div>
        <div className="ocr-assistant">
          <div className="ocr-agent-name">{m.author || "Team"}</div>
          <div className="ocr-content ocr-agent-bubble">
            <Markdown text={m.content} onCite={() => {}} activeCite={null} maxCite={0} />
          </div>
          {time}
        </div>
      </div>
    );
  }
  const sources = m.sources ?? [];
  const activeSource = sources.find((s) => s.index === active) ?? null;
  const done = m.status === "done";
  const copy = () => {
    navigator.clipboard?.writeText(m.content.replace(/\s*\[\d+(?:,\s*\d+)*\]/g, "")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });
  };
  return (
    <div className="ocr-row">
      <Avatar url={avatarUrl} small />
      <div className="ocr-assistant">
        {m.status === "searching" && !m.content ? (
          <div className="ocr-searching">
            <div className="ocr-spinner" />
            <span>{m.retrieval ? m.retrieval.label : "Looking through your content"}</span>
          </div>
        ) : (
          <div className="ocr-content">
            <Markdown
              text={m.content}
              onCite={(n) => setActive((a) => (a === n ? null : n))}
              activeCite={active}
              maxCite={Math.max(0, ...sources.map((s) => s.index))}
            />
            {m.status === "streaming" && <span className="ocr-caret" />}
          </div>
        )}
        {done && m.retrieval?.strategy === "qa" && (
          <div className="ocr-sources-head ocr-saved">
            <span className="ocr-strategy" title={m.retrieval.reason}>
              {strategyIcon("qa")}
              Answer written by the team
            </span>
          </div>
        )}
        {showSources && sources.length > 0 && m.status !== "searching" && (
          <div className="ocr-sources">
            <div className="ocr-sources-head">
              <span>Sources</span>
              {show.route && m.retrieval && (
                <span className="ocr-strategy" title={m.retrieval.reason}>
                  {strategyIcon(m.retrieval.strategy)}
                  {m.retrieval.label}
                </span>
              )}
              {done && show.grounding && <Grounding value={m.grounding} />}
            </div>
            <div className="ocr-chips">
              {sources.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  className="ocr-chip"
                  data-active={active === s.index}
                  onClick={() => setActive((a) => (a === s.index ? null : s.index))}
                  aria-expanded={active === s.index}
                >
                  <span className="ocr-chip-n">{s.index}</span>
                  <span className="ocr-chip-t" title={s.section ? `${s.title} > ${s.section}` : s.title}>
                    {s.section ? s.section.split(" > ").pop() : s.title}
                  </span>
                </button>
              ))}
            </div>
            {activeSource && <SourcePreview source={activeSource} answer={m.content} />}
          </div>
        )}
        {done && m.content && (show.copy || show.feedback) && (
          <div className="ocr-actions">
            {show.copy && (
              <button type="button" className="ocr-action" onClick={copy} aria-label="Copy answer" title="Copy">
                {copied ? <CheckIcon /> : <CopyIcon />}
              </button>
            )}
            {show.feedback && (
              <>
            <button
              type="button"
              className="ocr-action"
              data-active={m.rating === 1}
              onClick={() => onRate(m.rating === 1 ? 0 : 1)}
              aria-label="Helpful"
              title="Helpful"
            >
              <ThumbUpIcon />
            </button>
            <button
              type="button"
              className="ocr-action"
              data-active={m.rating === -1}
              onClick={() => onRate(m.rating === -1 ? 0 : -1)}
              aria-label="Not helpful"
              title="Not helpful"
            >
              <ThumbDownIcon />
            </button>
              </>
            )}
          </div>
        )}
        {time}
        {done && onHandoff && (
          <button type="button" className="ocr-handoff-offer" onClick={onHandoff}>
            <PersonIcon />
            {handoffLabel ?? "Talk to a person"}
          </button>
        )}
      </div>
    </div>
  );
}

export function DefaultLeadForm({ config, onSubmit, onDismiss }: LeadFormProps) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const uid = "ocr-lead" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <form
      className="ocr-lead"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setErr(null);
        try {
          await onSubmit({
            name: String(f.get("name") ?? "") || undefined,
            email: String(f.get("email") ?? ""),
            phone: String(f.get("phone") ?? "") || undefined,
          });
        } catch (x) {
          setErr((x as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="ocr-lead-title">{config.title}</div>
      {config.description && <p className="ocr-lead-desc">{config.description}</p>}
      {config.askName && (
        <label className="ocr-lead-field" htmlFor={uid + "n"}>
          <span>Name</span>
          <input id={uid + "n"} name="name" required autoComplete="name" />
        </label>
      )}
      <label className="ocr-lead-field" htmlFor={uid + "e"}>
        <span>Email</span>
        <input id={uid + "e"} name="email" type="email" required autoComplete="email" />
      </label>
      {config.askPhone && (
        <label className="ocr-lead-field" htmlFor={uid + "p"}>
          <span>Phone (optional)</span>
          <input id={uid + "p"} name="phone" type="tel" autoComplete="tel" />
        </label>
      )}
      {err && <div className="ocr-lead-err">{err}</div>}
      <div className="ocr-lead-actions">
        <button type="submit" className="ocr-lead-submit" disabled={busy}>
          {busy ? "Sending…" : "Send"}
        </button>
        <button type="button" className="ocr-lead-skip" onClick={onDismiss}>
          {config.mode === "before" ? "Skip" : "No thanks"}
        </button>
      </div>
    </form>
  );
}

function SourcePreview({ source, answer }: { source: ChatSource; answer: string }) {
  const parts = useMemo(() => splitHighlight(source.snippet, answer), [source.snippet, answer]);
  return (
    <div className="ocr-preview">
      <div className="ocr-preview-title">
        <span>{source.title}</span>
        {source.url && /^https?:\/\//.test(source.url) && (
          <a href={source.url} target="_blank" rel="noopener noreferrer" aria-label="Open source">
            <ExternalIcon />
          </a>
        )}
      </div>
      {source.section && <div className="ocr-preview-section">{source.section.split(" > ").join(" › ")}</div>}
      <div className="ocr-preview-text">
        {parts.map((p, i) => (p.mark ? <mark key={i} className="ocr-mark">{p.text}</mark> : <span key={i}>{p.text}</span>))}
      </div>
    </div>
  );
}

export function DefaultComposer({ placeholder, disabled, streaming, onSend, onStop, allowUploads, onUpload, isUploading }: ComposerProps) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputId = "ocr-input" + useId().replace(/[^a-zA-Z0-9]/g, "");
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 140) + "px";
  }, [value]);
  useEffect(() => {
    if (window.matchMedia?.("(pointer: fine)").matches) ref.current?.focus();
  }, []);
  const submit = () => {
    if (!value.trim() || streaming) return;
    onSend(value);
    setValue("");
  };
  return (
    <div className="ocr-composer">
      <div className="ocr-input-wrap">
        {allowUploads && (
          <>
            <button
              type="button"
              className="ocr-attach"
              onClick={() => fileRef.current?.click()}
              disabled={isUploading}
              aria-label="Attach a document"
              title="Attach a PDF, Word or text file"
            >
              {isUploading ? <div className="ocr-spinner" /> : <ClipIcon />}
            </button>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept=".pdf,.docx,.txt,.md,.csv,.json,.html"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUpload(f);
                e.target.value = "";
              }}
            />
          </>
        )}
        <label className="ocr-sr" htmlFor={inputId}>
          Message
        </label>
        <textarea
          id={inputId}
          ref={ref}
          className="ocr-input"
          rows={1}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        {streaming ? (
          <button type="button" className="ocr-send" onClick={onStop} aria-label="Stop answering">
            <StopIcon />
          </button>
        ) : (
          <button type="button" className="ocr-send" onClick={submit} disabled={disabled || !value.trim()} aria-label="Send message">
            <SendIcon />
          </button>
        )}
      </div>
    </div>
  );
}
