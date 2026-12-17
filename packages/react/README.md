# @oneclick-rag/react

Drop-in AI chat for React and Next.js that answers from your app's own content (files, website, APIs, databases), with a citation for every answer. Works with a OneClick RAG dashboard.

```bash
npm install @oneclick-rag/react
```

```tsx
import { OneClickChat } from "@oneclick-rag/react";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <OneClickChat apiKey="pk_..." baseUrl="https://your-dashboard.example.com" />
      </body>
    </html>
  );
}
```

## Customize at any level

```tsx
// 1. A built-in theme: signal (default), cobalt, midnight, paper, glass, bloom, forest
<OneClickChat apiKey="pk_..." theme="midnight" colorScheme="auto" />

// 2. Design tokens (also available as CSS variables: --ocr-primary, --ocr-radius, ...)
<OneClickChat apiKey="pk_..." themeOverrides={{ primary: "#e11d48", radius: 8, launcherShape: "pill" }} />

// 3. Your own classes on any part
<OneClickChat apiKey="pk_..." classNames={{ panel: "shadow-2xl", userMessage: "font-medium" }} />

// 4. Replace parts
<OneClickChat apiKey="pk_..." components={{ Header: MyHeader }} />

// 5. Headless
const chat = useOneClickChat({ apiKey: "pk_...", baseUrl: "..." });
chat.sendMessage("How do refunds work?");
```

Set `unstyled` to remove all built-in CSS. Leave `theme` out to use the theme saved in the dashboard, which updates live without redeploying.

Script tag for non-React sites: `<script src="https://your-dashboard/widget.js" data-key="pk_..." defer></script>`

MIT licensed.
