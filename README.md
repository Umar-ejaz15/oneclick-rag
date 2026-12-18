# One Click Smart RAG Framework

An importable AI chat component plus a dashboard that turns your files, website, APIs and databases into an assistant that answers from them, with a citation for every answer.

```
apps/dashboard          Next.js dashboard + the RAG engine + the public API      → http://localhost:3000
packages/react          @oneclick-rag/react: the chat component for websites, React and Next.js (+ /core for any JS runtime)
packages/react-native   @oneclick-rag/react-native: a native chat component for React Native and Expo (Android, iOS)
```

**Runs everywhere:** any website (script tag), React and Next.js, React Native and Expo, Android, iOS and Flutter (WebView with the hosted page at `/chat/pk_…`), Electron and Tauri, browser extensions, iframes (Notion, Google Sites, LMS pages), share links and QR codes, your backend (HTTP API) and AI tools (MCP server, llms.txt). Code for each is on the dashboard's Install page and in the docs under "Mobile and desktop apps".

## What's inside

- **Public site:** landing page with a live departure-board demo, docs, how it works, a live gallery of all seven widget themes, about, changelog and privacy.
- **Dashboard:** projects, knowledge (sources and saved answers), playground (with strategy comparison), evaluate, appearance studio, install, integrations, inbox, insights, leads, settings, light and dark mode.
- **Support features:** human handoff with a live inbox, lead capture in the chat, saved answers that override retrieval, coverage-gap analytics, CSV/JSON export, webhooks (signed with HMAC-SHA256), optional PII removal and data retention.
- **What competitors don't have:** a grounding score on every answer (share of the answer backed by its cited sources, no extra model call), an evaluation lab that runs a test set through every retrieval strategy and scores them, test questions generated from your own content, and every project served as an MCP server and as llms.txt.
- **Design:** a transit-map identity. The Smart router is an interchange, each retrieval strategy is a coloured line (with its own letter and stroke pattern, so colour is never the only signal), and signal yellow marks only where you are and the route being travelled. Type is Overpass. The design was built with [Impeccable](https://github.com/pbakaus/impeccable) and passes its anti-pattern detector (`npx impeccable detect`). Product facts for future design work are in `apps/dashboard/PRODUCT.md`.

## Run it (Windows, macOS or Linux)

You need **Node.js 20.9 or newer** (Node 22 LTS recommended). No database to install.

```bash
cd oneclick-rag
npm install          # also builds the chat package
npm run dev          # dashboard on http://localhost:3000
```

1. Open http://localhost:3000, click **Get started** and create an account.
2. Create a project and add knowledge (a PDF, your website, some text).
3. Open **Settings**, choose an AI model and paste its key. Gemini and Groq have free tiers. Click **Test connection**.
4. Try it in **Playground**, style it in **Appearance**, copy the code from **Install**.

The first time you add knowledge, the local search model (all-MiniLM-L6-v2, about 23 MB) downloads once into `apps/dashboard/data/models`. Everything after that works offline.

Without any AI key the assistant still works: it searches your content and replies with the best quoted sentences and citations.

### Neon and Vercel

The app talks to Neon through Neon's serverless driver (`@neondatabase/serverless`, queries over HTTPS) whenever `DATABASE_URL` points at `*.neon.tech`. Put the pooled connection string in `apps/dashboard/.env.local`:

```
DATABASE_URL=postgresql://...-pooler...neon.tech/neondb?sslmode=require
```

Tables and the pgvector extension are created on first start. With a hosted database, new projects use the **Lite** search model by default, because the local model's runtime (about 290 MB) is over Vercel's function size limit. For better search on Vercel, choose an embedding API in Settings instead.

Deploying the dashboard to Vercel (tested: pages, sign-up, uploads with indexing after the response, chat and the cron route all work against Neon):

1. Push the repo to GitHub and import it in Vercel. Set **Root Directory** to `apps/dashboard` (the included `vercel.json` installs from the repo root so the chat package gets built).
2. Add environment variables: `DATABASE_URL` (Neon pooled string), `AUTH_SECRET` (any long random string), `COOKIE_SECURE=1`, `CRON_SECRET` (any random string), and optionally `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`.
3. Deploy. Indexing runs after each request with `after()`, and a daily Vercel Cron job calls `/api/cron/sync` for auto re-sync (Vercel's Hobby plan allows one cron run per day).

Vercel limits to know: request bodies are capped at 4.5 MB, so larger uploads need a long-running host (Railway, Render, a VPS), and very large website or database syncs can hit the 300-second function limit.

### Production

```bash
npm run build
npm start
```

Set `NEXT_PUBLIC_REPO_URL` to your GitHub repo to show a GitHub link in the site header.

Optional settings live in `apps/dashboard/.env.local` (see `.env.example`): a default AI model for all projects, `DATABASE_URL` to use a hosted Postgres with pgvector (Supabase, Neon) instead of the built-in one, and `COOKIE_SECURE=1` when served over https.

## What makes it "smart": the retrieval router

Plain "chunk, embed, similarity search" RAG returns text that *looks* similar to the question, which is not always the text that answers it. This framework has four strategies and a router that picks one for every question:

| Strategy | When Smart picks it | How it works |
|---|---|---|
| **Full context** | All content fits the model (under 24k tokens by default) | Nothing is searched. The model reads every document whole. |
| **Tree reasoning** (vectorless) | Content is too big to read at once | Every document is indexed as a table of contents (from headings, PDF pages, web pages). The AI reads the outline, reasons about which sections hold the answer, then reads only those. For big collections it picks documents first, then sections. Inspired by PageIndex and IBM's STAIR. |
| **Hybrid search** | Huge or row-shaped data, no AI model, or tree reasoning wasn't confident | pgvector similarity plus Postgres full-text search, merged with reciprocal rank fusion. Follow-up questions are rewritten to stand alone first. |
| Vector / keyword | Only when forced | Kept as baselines for evaluation. |

Each answer records which strategy was used and why. **Playground, Compare strategies** runs one question through all six options side by side with timings, tokens read, sources and answers, which is useful for the evaluation chapter of the report.

Every document is indexed three ways at once (tree sections, vectors, full-text), so switching strategy never needs re-indexing.

## Knowledge sources

- **Files:** PDF, Word (.docx), Markdown, text, HTML, CSV, JSON (25 MB each)
- **Websites:** crawls same-domain pages, reads `sitemap.xml`, skips menus and footers
- **JSON APIs:** any endpoint returning a list; each record becomes a document
- **Databases:** PostgreSQL, MySQL, MongoDB. Columns named like password, token, hash, secret or card are always skipped.
- **Auto sync:** websites, APIs and databases re-sync every 15 minutes, hourly, every 6 hours or daily. Only changed pages or rows are re-indexed, and deleted ones are removed.
- **Sync on change:** your backend can call `POST /api/v1/sync` with the secret key right after saving data.
- **Visitor uploads:** optional. A visitor can attach a document in the chat; it is searchable only inside their own conversation.

## The npm package: `@oneclick-rag/react`

```tsx
import { OneClickChat } from "@oneclick-rag/react";

<OneClickChat apiKey="pk_..." baseUrl="http://localhost:3000" />
```

Five levels of customization, mixable:

1. **Theme:** `theme="midnight"` (signal, cobalt, midnight, paper, glass, bloom, forest), or leave it out to use the theme saved in the dashboard, which updates live without redeploying.
2. **Tokens:** `themeOverrides={{ primary: "#e11d48", radius: 8 }}`, or CSS variables such as `.ocr-root { --ocr-primary: hotpink }`. The widget's own variables have zero specificity, so your CSS always wins.
3. **Classes:** `classNames={{ panel: "shadow-2xl", userMessage: "font-medium" }}` (Tailwind works).
4. **Components:** `components={{ Header: MyHeader, Message: MyMessage }}`.
5. **Headless:** `useOneClickChat({ apiKey, baseUrl })` returns `messages`, `status`, `sendMessage`, `stop`, `reset`, `rate`, `uploadFile`. Or `unstyled` to drop all built-in CSS.

Other props: `mode` (floating, inline, fullscreen), `colorScheme` (light, dark, auto), `botName`, `welcomeTitle`, `welcomeMessage`, `suggestedQuestions`, `placeholder`, `position`, `showSources`, `allowUploads`, `metadata`, `persist`, `strategy`, `onMessage`, `onError`, `open`/`onOpenChange`.

**Any website, no React:**

```html
<script src="http://localhost:3000/widget.js" data-key="pk_..." defer></script>
```

### Publishing the package to npm

```bash
cd packages/react
npm login
npm publish --access public
```

Publish `packages/react` first, then `packages/react-native` (it depends on `@oneclick-rag/react` 1.1 or newer).

The `@oneclick-rag` scope must exist on npm first (create a free organization with that name), or rename the package in `packages/react/package.json`, for example to `oneclick-rag-react`. Until then, other projects can install it from the folder: `npm install ../oneclick-rag/packages/react`.

## Public API

All endpoints accept `x-api-key: pk_...` (public) or `Authorization: Bearer sk_...` (secret) and send CORS headers.

| Method | Path | Key | Purpose |
|---|---|---|---|
| GET | `/api/v1/config` | public | Widget appearance from the dashboard |
| POST | `/api/v1/chat` | public | Ask a question. Streams Server-Sent Events: `meta`, `retrieval`, `sources`, `delta`, `done`, `error` |
| GET | `/api/v1/conversations/:id` | public | Restore a conversation after reload |
| POST | `/api/v1/feedback` | public | `{ messageId, rating: -1 \| 0 \| 1 }` |
| POST | `/api/v1/upload` | public | Visitor document upload (when enabled) |
| GET, POST | `/api/v1/sources` | secret | List sources, upload a file, add a website/API/database |
| POST | `/api/v1/sync` | secret | Re-sync one source (`{ sourceId }`) or all syncable sources |
| GET | `/widget.js` | none | Script-tag build of the widget |

## Architecture

```
Browser (any site)                        Dashboard server (Next.js 16)
┌──────────────────────┐   SSE   ┌──────────────────────────────────────────────┐
│ @oneclick-rag/react  │ ──────▶ │ /api/v1/chat                                 │
│  OneClickChat        │         │   └ Smart router ─┬─ full context            │
│  useOneClickChat     │         │                   ├─ tree reasoning (LLM)    │
└──────────────────────┘         │                   └─ hybrid (pgvector + FTS) │
                                 │   └ answer with citations (any OpenAI API)   │
Files · Websites · APIs · DBs ─▶ │ Ingestion queue: parse → tree → chunk →      │
                                 │   embed (local MiniLM / API / lite)          │
                                 │ Scheduler: auto re-sync, changed docs only   │
                                 │ PGlite (embedded Postgres + pgvector)        │
                                 └──────────────────────────────────────────────┘
```

Main engine files: `apps/dashboard/lib/rag/` (`retrieve.ts` router and strategies, `ingest.ts` indexing queue, `loaders.ts` sources, `parse.ts` document trees, `answer.ts` prompts and citations).

## Troubleshooting

- **"The local embedding model could not load":** your network blocked the one-time model download. In Settings, switch embeddings to Lite or an embedding API.
- **"The AI model rejected the API key":** re-paste the key in Settings and click Test connection.
- **Reset everything:** stop the server and delete `apps/dashboard/data`.
- **Port in use:** change the port in `apps/dashboard/package.json` and use the new address as `baseUrl`.
