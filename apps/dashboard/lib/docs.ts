/** Public documentation. "#" headings become sections, "##" sub-sections */
export type Doc = { slug: string; title: string; summary: string; body: string };

export const DOCS: Doc[] = [
  {
    slug: "",
    title: "Getting started",
    summary: "Run the dashboard, make a project, and get your first cited answer.",
    body: `# What you need
Node.js 20.9 or newer. Nothing else: the database (Postgres with pgvector) runs inside the app, and the search model downloads once on first use.

# Run it
\`\`\`bash
cd oneclick-rag
npm install
npm run dev
\`\`\`
Open http://localhost:3000, create an account, then create a project. A project is one assistant with its own knowledge, look and keys.

# Add knowledge
On the Knowledge page, upload a PDF or Word file, add your website's address, connect a JSON API or a database. Each source shows its progress and turns Ready when indexing finishes, usually within seconds.

# Connect an AI model
On the Settings page pick a provider and paste its key, then press Test connection. Google Gemini and Groq both have free tiers, and Ollama runs models on your own computer. Without a model the assistant still works: it searches and replies with the best quoted sentences, with citations.

# Try it, then ship it
Ask questions on the Playground page, choose a theme on the Appearance page, and copy the snippet from the Install page into your app. The next pages cover each of those in detail.`,
  },
  {
    slug: "react",
    title: "React component",
    summary: "Add OneClickChat to a React or Next.js app.",
    body: `# Install
\`\`\`bash
npm install @oneclick-rag/react
\`\`\`
Until the package is published to npm, install it from the project folder: \`npm install ../oneclick-rag/packages/react\`.

# Add it to your layout
\`\`\`tsx
import { OneClickChat } from "@oneclick-rag/react";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <OneClickChat apiKey="pk_..." baseUrl="http://localhost:3000" />
      </body>
    </html>
  );
}
\`\`\`
The component is already a client component, so it can sit in a Next.js App Router layout as is.

# Modes
| Prop | What it does |
|---|---|
| mode="floating" | A launcher button in the corner that opens a chat window. The default. |
| mode="inline" | Fills its parent element, for a help page or a sidebar. |
| mode="fullscreen" | Covers the whole page. |

# Props
| Prop | Type | Notes |
|---|---|---|
| apiKey | string | Public key from the Install page. Required. |
| baseUrl | string | Where your dashboard runs. |
| theme | "dashboard", a theme name, or tokens | Defaults to the theme saved in the dashboard. |
| themeOverrides | tokens | Applied last. |
| colorScheme | "light", "dark", "auto" | Auto follows the visitor's system. |
| botName, avatarUrl, welcomeTitle, welcomeMessage, placeholder | string | Override the dashboard's words. |
| suggestedQuestions | string[] | Starter questions. |
| position | "bottom-right", "bottom-left" | Floating mode only. |
| showSources, allowUploads, showBranding | boolean | Override dashboard settings. |
| defaultOpen, open, onOpenChange | | Control the floating window. |
| metadata | object | Saved with each message, visible in Conversations. |
| persist | boolean | Keep the conversation after reload. Default true. |
| headerSubtitle, disclaimer, teaser | string | Line under the name, small print above the input, speech bubble next to the closed button. |
| showTimestamps, showAvatars, showFeedback, showCopy, showRoute, showGrounding, showStatusDot | boolean | What appears around each answer. |
| autoOpenSeconds | number | Open by itself after N seconds, once per visit. 0 = never. |
| hideOnMobile | boolean | Hide the floating chat on phones. |
| onMessage, onError | functions | Called when an answer finishes or fails. |`,
  },
  {
    slug: "script-tag",
    title: "Any website",
    summary: "One script tag for WordPress, Shopify, plain HTML and the rest.",
    body: `# The tag
Paste this before the closing body tag:
\`\`\`html
<script src="http://localhost:3000/widget.js" data-key="pk_..." defer></script>
\`\`\`
The script is served by your own dashboard, so it always matches your version.

# Options
| Attribute | Values |
|---|---|
| data-theme | signal, cobalt, midnight, paper, glass, bloom, forest |
| data-color-scheme | light, dark, auto |
| data-mode | floating, inline (needs data-target) |
| data-target | A CSS selector, such as #help-chat |
| data-base-url | Only if the dashboard lives somewhere other than the script's address |

# From JavaScript
\`\`\`js
const chat = window.OneClickRAG.init({
  apiKey: "pk_...",
  baseUrl: "http://localhost:3000",
  themeOverrides: { primary: "#e11d48" },
});
chat.destroy();
\`\`\``,
  },
  {
    slug: "apps",
    title: "Mobile and desktop apps",
    summary: "React Native, Android, iOS, Flutter, Electron, Tauri, extensions, links and iframes.",
    body: `# Where it runs
| Platform | How |
|---|---|
| Any website | One script tag |
| React and Next.js | @oneclick-rag/react |
| React Native and Expo (Android, iOS) | @oneclick-rag/react-native, a native component |
| Android (Kotlin, Java) | WebView with the hosted chat page |
| iOS (SwiftUI, UIKit) | WKWebView with the hosted chat page |
| Flutter | webview_flutter with the hosted chat page |
| Electron and Tauri | Script tag in your page, or a window with the hosted chat page |
| Browser extensions | iframe of the hosted chat page in a side panel or popup |
| Notion, Google Sites, LMS pages | iframe of the hosted chat page |
| Email, WhatsApp, QR codes | A link to the hosted chat page |
| Your own backend | HTTP API with the secret key |
| AI tools (Claude, Cursor) | MCP server and llms.txt |

# The hosted chat page
Every project has a full-screen chat at:
\`\`\`
https://your-app/chat/pk_...
\`\`\`
Add ?scheme=dark, ?scheme=auto or ?theme=midnight to change the look. It uses the same knowledge, theme and Inbox as the website widget, and because it calls the API from its own address it works inside any WebView without CORS or domain settings.

# React Native
\`\`\`bash
npm install @oneclick-rag/react-native @react-native-async-storage/async-storage
\`\`\`
\`\`\`tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { OneClickChat } from "@oneclick-rag/react-native";

<OneClickChat apiKey="pk_..." baseUrl="https://your-app" storage={AsyncStorage} />
// mode="floating" adds a chat button that opens a full-screen sheet
\`\`\`
Replies stream through XMLHttpRequest, which React Native supports on Android and iOS. useOneClickChat is exported for custom designs.

# Any other JavaScript runtime
@oneclick-rag/react/core has the API client and the headless hook with no DOM or CSS: Capacitor, Ionic, Electron renderers, Tauri and Node scripts can all use it. Pass your own storage (getItem, setItem, removeItem, sync or async) and transport ("fetch" or "xhr") if needed.

# Allowed domains and apps
Native Android and iOS requests send no origin and are always accepted. Electron (file:// or app://), Capacitor on iOS, Tauri and browser extensions send "null" or an app address: these are accepted while "Allow mobile and desktop apps" is on in Settings (it is by default). Capacitor on Android uses http://localhost, so add localhost to the allowed domains if you limit them.`,
  },
  {
    slug: "customizing",
    title: "Customizing",
    summary: "Five levels, from one prop to a fully custom interface.",
    body: `# 1. Themes
Seven built-in themes: signal, cobalt, midnight, paper, glass, bloom and forest. Leave the theme prop out to use the one chosen on the Appearance page; changes there go live without a redeploy.
\`\`\`tsx
<OneClickChat apiKey="pk_..." theme="midnight" colorScheme="auto" />
\`\`\`

# 2. Tokens
Every visual decision is a token.

| Group | Tokens |
|---|---|
| Colours | primary, primaryText, background, surface, text, mutedText, border, highlight, headerBackground, headerText, userBubble, userText, launcherBackground, launcherText |
| Shape | radius, bubbleRadius, borderWidth, shadow, backdropBlur, width, height |
| Type and spacing | fontFamily, fontSize, density ("compact", "comfortable", "spacious") |
| Layout | headerStyle ("solid", "minimal"), messageStyle ("plain", "bubbles"), suggestionStyle ("list", "chips"), inputStyle ("filled", "outlined", "underline") |
| Chat button | launcherShape ("squircle", "circle", "pill"), launcherIcon ("chat", "sparkle", "help", "headset", "book", "avatar"), launcherSize, offsetX, offsetY, animation ("pop", "slide", "fade", "none") |

\`\`\`tsx
<OneClickChat
  apiKey="pk_..."
  themeOverrides={{ primary: "#e11d48", radius: 8, density: "compact", messageStyle: "bubbles", launcherIcon: "sparkle" }}
  teaser="Questions about delivery? Ask me."
/>
\`\`\`
Each token is also a CSS variable. The widget sets them with zero specificity, so your stylesheet always wins:
\`\`\`css
.ocr-root { --ocr-primary: #e11d48; --ocr-radius: 8px; }
\`\`\`

# 3. Classes
Add classes to any part: root, launcher, panel, header, messages, welcome, suggestion, message, userMessage, assistantMessage, sources, composer, input, sendButton, footer.
\`\`\`tsx
<OneClickChat apiKey="pk_..." classNames={{ panel: "shadow-2xl ring-1 ring-black/5", userMessage: "font-medium" }} />
\`\`\`

# 4. Replace parts
Swap Launcher, Header, Welcome, Message or Composer for your own component. It receives the same props the built-in one gets.
\`\`\`tsx
import { OneClickChat, type HeaderProps } from "@oneclick-rag/react";

function MyHeader({ title, onClose }: HeaderProps) {
  return <div className="flex justify-between p-3"><b>{title}</b><button onClick={onClose}>Close</button></div>;
}

<OneClickChat apiKey="pk_..." components={{ Header: MyHeader }} />
\`\`\`

# 5. Headless
Use the hook and render everything yourself. Set unstyled on the component to drop all built-in CSS instead.
\`\`\`tsx
const chat = useOneClickChat({ apiKey: "pk_...", baseUrl: "http://localhost:3000" });
// chat.messages, chat.status, chat.sendMessage(text), chat.stop(), chat.reset(),
// chat.rate(messageId, 1), chat.uploadFile(file), chat.config
\`\`\``,
  },
  {
    slug: "knowledge",
    title: "Knowledge and sync",
    summary: "Files, websites, APIs and databases, kept current automatically.",
    body: `# Files
PDF, Word (.docx), Markdown, plain text, HTML, CSV and JSON, up to 25 MB each. PDFs keep their pages as sections; Word, HTML and Markdown keep their headings. CSV and JSON rows each become a record.

# Websites
Enter an address and a page limit. The crawler reads sitemap.xml when there is one, stays on your domain, skips menus, headers and footers, and can be limited to one path such as /docs.

# JSON APIs
Any endpoint that returns a list. Set a data path (data.items) if the list is nested, an ID field so changes and deletions are tracked, and a link template such as https://shop.com/products/{slug} so answers link to the right page.

# Databases
PostgreSQL (including Supabase and Neon), MySQL or MariaDB, and MongoDB. Choose tables or collections, or leave the list empty to read up to 30. Use a read-only database user. Columns whose names look like passwords, tokens, hashes, secrets or card numbers are always skipped, and you can list more to leave out.

# Auto sync
Websites, APIs and databases can re-sync every 15 minutes, hourly, every 6 hours or daily. Every document has a content hash, so only changed documents are re-indexed and removed ones are deleted.

# Sync on save
Call this from your backend right after data changes:
\`\`\`js
await fetch("http://localhost:3000/api/v1/sync", {
  method: "POST",
  headers: { Authorization: "Bearer " + process.env.ONECLICK_SECRET_KEY },
});
\`\`\`

# Visitor uploads
Turn on Let visitors attach documents in Settings. An uploaded file is only searchable inside that visitor's own conversation.`,
  },
  {
    slug: "api",
    title: "HTTP API",
    summary: "Every endpoint the widget uses, open to your own code.",
    body: `# Keys
Public keys (pk_) are safe in browser code and only allow chatting. Secret keys (sk_) manage knowledge and belong on your server. Send the public key as the x-api-key header and the secret key as Authorization: Bearer.

# Endpoints
| Method | Path | Key | Purpose |
|---|---|---|---|
| GET | /api/v1/config | public | Appearance saved in the dashboard |
| POST | /api/v1/chat | public | Ask a question; streams the answer |
| GET | /api/v1/conversations/:id | public | Restore a conversation |
| POST | /api/v1/feedback | public | Rate an answer -1, 0 or 1 |
| POST | /api/v1/upload | public | Visitor upload, when enabled |
| GET, POST | /api/v1/sources | secret | List sources, upload a file, add a website, API or database |
| POST | /api/v1/sync | secret | Re-sync one source or all of them |
| GET | /widget.js | none | The script-tag build |

# Streaming chat
\`\`\`bash
curl -N -X POST http://localhost:3000/api/v1/chat \\
  -H "x-api-key: pk_..." -H "content-type: application/json" \\
  -d '{"message":"What is your refund policy?","conversationId":"c_test_123456"}'
\`\`\`
The response is Server-Sent Events, in this order:
| Event | Data |
|---|---|
| meta | conversationId, messageId |
| retrieval | strategy, label, reason: which route the Smart router took and why |
| sources | the passages, each with title, section, url and snippet |
| delta | a piece of answer text |
| done | messageId, latencyMs |
| error | message |

# Upload from your server
\`\`\`bash
curl -X POST http://localhost:3000/api/v1/sources \\
  -H "Authorization: Bearer sk_..." -F "file=@handbook.pdf"
\`\`\``,
  },
  {
    slug: "inbox-leads-integrations",
    title: "Inbox, leads and integrations",
    summary: "Human handoff, lead capture, saved answers, evaluation, MCP, llms.txt and webhooks.",
    body: `# Talk to a person
Turn it on in Settings, Talk to a person. Visitors then see a person button in the chat header, and the offer appears under any answer the assistant couldn't find. The conversation moves to the top of the Inbox with a yellow marker. While you are replying the assistant stays quiet; press Hand back to let it answer again, or Resolve to close it. The widget checks for your replies every few seconds, so nothing else needs to run.

# Lead capture
Settings, Lead capture asks for a name and email (and optionally a phone number) inside the chat: before the first question, after a set number of answers, or only when the assistant can't answer. Leads appear on the Leads page, linked to their conversation, and export as CSV.

# Saved answers
A saved answer is your own wording for a question. When a visitor asks something close enough, it is sent as is, before any search and without the AI model. Add them in Knowledge, Saved answers; write one from a coverage gap on the Insights page; or click Improve this answer under any reply in the Inbox. Strictness is set in Settings.

# Grounding
Every answer gets a grounding score: the share of its sentences whose content words appear in the passages it cites. It needs no extra model call. Visitors see it next to the sources, and Insights tracks it per line and over time. A low score is a sign the model added things that aren't in your content.

# Evaluate
Write test questions with the terms a correct answer must contain and the document it should cite, or press Generate from content to have them written from your knowledge. Run them through any mix of lines and compare pass rate, right-document rate, grounding, speed and how much context each line read.

# MCP server
Every project is an MCP server (Streamable HTTP). Add this to Claude, Cursor or any MCP client:
\`\`\`json
{ "mcpServers": { "knowledge": { "type": "http", "url": "https://your-app/api/mcp?key=pk_..." } } }
\`\`\`
Tools: search_knowledge (passages with titles and links), ask (a cited answer from the Smart router) and list_documents. It uses the public key, so it can read only what the chat window can.

# llms.txt
GET /api/v1/llms?key=pk_... returns a Markdown index of your knowledge in the llms.txt format; add &full=1 for the full text.

# Webhooks
On the Integrations page, set a URL and choose events: lead.created, handoff.requested, message.unanswered, feedback.negative. Each POST carries the header x-oneclick-signature: sha256=HMAC-SHA256(secret, raw body). Deliveries and their status codes are listed on the same page.

# Privacy
Remove personal details replaces emails, phone numbers, card numbers and ID numbers with placeholders in stored messages and in newly indexed content. The question still reaches the AI model as typed. Delete conversations after N days runs with the daily sync.`,
  },
  {
    slug: "self-hosting",
    title: "Self-hosting",
    summary: "Production builds, settings and keeping it secure.",
    body: `# Build and run
\`\`\`bash
npm run build
npm start
\`\`\`

# Settings
Put these in apps/dashboard/.env.local. All are optional.
| Variable | What it does |
|---|---|
| LLM_BASE_URL, LLM_API_KEY, LLM_MODEL | A default AI model for every project |
| DATABASE_URL | Use a hosted Postgres with pgvector instead of the built-in one. Neon addresses use Neon's HTTPS driver automatically |
| DEFAULT_EMBEDDINGS | local or lite: the search model new projects start with (lite by default with a hosted database) |
| CRON_SECRET | Protects /api/cron/sync, which Vercel Cron calls for auto re-sync |
| DATA_DIR | Where the built-in database, uploads and search model live |
| AUTH_SECRET | Signs login sessions; generated automatically if missing |
| COOKIE_SECURE | Set to 1 when the dashboard is served over https |

# Security
Limit which websites may use a public key under Settings, Allowed domains. Each visitor is rate limited per minute. API keys for models and databases stay on the server and are masked in the dashboard.

# Reset
Stop the server and delete apps/dashboard/data to start from nothing.`,
  },
];

export const docBySlug = (slug: string) => DOCS.find((d) => d.slug === slug);
