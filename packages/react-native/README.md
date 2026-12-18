# @oneclick-rag/react-native

A native chat for React Native and Expo apps (Android and iOS) that answers from your own website, files and databases, and shows the source of every answer.

```bash
npm install @oneclick-rag/react-native @react-native-async-storage/async-storage
```

```tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { OneClickChat } from "@oneclick-rag/react-native";

export default function HelpScreen() {
  return <OneClickChat apiKey="pk_..." baseUrl="https://your-app" storage={AsyncStorage} />;
}
```

- `mode="inline"` (default) fills its parent; `mode="floating"` adds a chat button that opens a full-screen sheet.
- Theme, greeting and starter questions come from the dashboard. Props override them: `theme`, `colorScheme`, `botName`, `welcomeTitle`, `welcomeMessage`, `suggestedQuestions`, `placeholder`, `showSources`, `showBranding`.
- Replies stream through XMLHttpRequest, so no polyfills are needed.
- `useOneClickChat` is exported for your own design.

Get the public key from your dashboard's Install page. MIT licensed.
