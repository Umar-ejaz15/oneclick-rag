export const GUIDE_DOCS: { title: string; text: string }[] = [
  {
    title: "Getting started",
    text: `# Getting started with OneClick RAG

OneClick RAG turns your files, website and database into a chat assistant that you add to any app with one component.

## How it works
1. Create a project in the dashboard.
2. Add knowledge: upload PDF, Word, Markdown, CSV or JSON files, add a website address, a JSON API, or connect a Postgres, MySQL or MongoDB database.
3. Try it in the Playground and style it on the Appearance page.
4. Copy the install snippet from the Install page into your app.

## Install in a React or Next.js app
Run npm install @oneclick-rag/react, then render the component anywhere, for example in your root layout:

\`\`\`tsx
import { OneClickChat } from "@oneclick-rag/react";

<OneClickChat apiKey="pk_your_public_key" baseUrl="https://your-dashboard.com" />
\`\`\`

In Next.js App Router the component is already a client component, so it can go straight into app/layout.tsx.

## Install on any website
Paste one script tag before the closing body tag. It works on WordPress, Shopify, plain HTML and any framework:

\`\`\`html
<script src="https://your-dashboard.com/widget.js" data-key="pk_your_public_key" defer></script>
\`\`\`

## Keys
Each project has a public key (pk_) that is safe to put in browser code, and a secret key (sk_) for server-to-server calls like uploading documents or triggering a re-sync. Never put the secret key in frontend code. You can limit which domains may use the public key in Settings, under Allowed domains.`,
  },
  {
    title: "Customizing the chat",
    text: `# Customizing the chat

The chat can look like OneClick's own themes, like your brand, or like nothing we designed at all. There are five levels, and you can mix them.

## Level 1: pick a theme
Choose Signal, Cobalt, Midnight, Paper, Glass, Bloom or Forest on the Appearance page. The widget reads the saved theme from the dashboard, so design changes go live without redeploying your app. You can also force a theme in code with theme="midnight".

## Level 2: change tokens
Pass themeOverrides with any token: primary, background, surface, text, mutedText, border, highlight, userBubble, radius, bubbleRadius, fontFamily, launcherShape, width and height. For example themeOverrides={{ primary: "#e11d48", radius: 8 }}.

Every token is also a CSS variable such as --ocr-primary or --ocr-radius. The widget's variables have zero specificity, so a rule like .ocr-root { --ocr-primary: hotpink } in your own CSS always wins.

## Level 3: your own classes
The classNames prop adds classes to each part: root, launcher, panel, header, messages, welcome, suggestion, message, userMessage, assistantMessage, sources, composer, input, sendButton and footer. Tailwind classes work.

## Level 4: replace parts
The components prop swaps a part for your own React component: Launcher, Header, Welcome, Message or Composer. Your component receives the same props the built-in one gets.

## Level 5: headless
Set unstyled to remove all built-in CSS, or skip the component entirely and use the useOneClickChat hook. It returns messages, status, sendMessage, stop, reset, rate and uploadFile, and you render whatever UI you want.

## Dark mode
colorScheme can be light, dark or auto. Auto follows the visitor's system setting and keeps your brand colour.`,
  },
  {
    title: "Retrieval strategies",
    text: `# Retrieval strategies

Classic RAG splits documents into chunks, turns them into vectors and returns whatever is most similar to the question. Similar is not always relevant, and chunking throws away the structure of a document. OneClick RAG has four strategies and a Smart router that picks between them for every question.

## Full context
When all of a project's content fits in the AI model's context window, nothing is searched. The model reads every document in full, so nothing can be missed. Smart uses this when content is under the full context budget, 24,000 tokens by default.

## Vectorless tree reasoning
Inspired by PageIndex and STAIR. While indexing, every document becomes a table of contents tree built from its headings, PDF pages or website pages. At question time the AI reads that outline, reasons about which sections hold the answer, and only then reads those sections in full. No vectors and no chunking are involved, and every answer points to a named section such as Shipping > Returns. For very large collections it first picks documents, then sections inside them.

## Hybrid search
Vector similarity and keyword search run together and are merged with reciprocal rank fusion. Follow-up questions are rewritten into standalone questions first. This works best for large, fast-changing or row-shaped content such as database tables.

## Smart router
Smart is the default. Without an AI model it uses hybrid search. If the content fits the model, it uses full context. Otherwise it uses tree reasoning, and if the AI isn't confident it falls back to hybrid search. Each answer shows which strategy was used and why.

## Comparing strategies
The Playground has a Compare view that runs one question through every strategy side by side, with timing and the passages each one found.`,
  },
  {
    title: "Knowledge sources and sync",
    text: `# Knowledge sources and auto sync

## Files
PDF, Word (.docx), Markdown, plain text, HTML, CSV and JSON. PDFs keep their pages as sections, Word and Markdown keep their headings.

## Websites
Enter an address and a page limit. The crawler reads sitemap.xml when the site has one, stays on the same domain and skips menus and footers.

## JSON APIs
Point at any endpoint that returns a list, such as /api/products. Each record becomes a document. You can set the data path, the ID field and a link template like https://shop.com/products/{slug}.

## Databases
Postgres, MySQL and MongoDB. Choose tables or collections, or leave it empty to read all of them. Columns that look like passwords, tokens or card numbers are always skipped.

## Auto sync
Websites, APIs and databases can re-sync every 15 minutes, hourly or daily. Only documents whose content changed are re-indexed, and deleted rows or pages are removed. Your backend can also trigger a sync right after data changes by calling POST /api/v1/sync with the secret key.

## Visitor uploads
When enabled in Settings, visitors can attach a document in the chat. It is only searchable inside that visitor's conversation.`,
  },
  {
    title: "AI models",
    text: `# AI models

OneClick RAG works with any OpenAI-compatible API: Google Gemini, Groq, OpenAI, OpenRouter, or Ollama running on your own computer. Pick a provider in Settings, paste the API key and choose a model. Gemini and Groq both have free tiers.

Search does not need an API key. Embeddings run locally with the all-MiniLM-L6-v2 model, which downloads once (about 23 MB). There is also a Lite option that needs no download, and you can use an embedding API instead.

Without any AI model the chat still works: it quotes the most relevant sentences from your content, with citations.`,
  },
];
