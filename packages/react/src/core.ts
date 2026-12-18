/**
 * Platform-neutral core: no DOM, no CSS. Used by @oneclick-rag/react-native and any custom UI
 * (Electron, Capacitor, Tauri, browser extensions, React Native, Node scripts).
 */
export { createClient, randomId } from "./client";
export type { OneClickClient, StreamHandlers, DoneEvent, Transport } from "./client";
export { useOneClickChat } from "./useOneClickChat";
export type { UseOneClickChatOptions, ChatStorage } from "./useOneClickChat";
export { themes, themeNames, createTheme, toDark } from "./themes";
export * from "./types";
