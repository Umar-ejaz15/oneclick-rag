import { createRoot, type Root } from "react-dom/client";
import { OneClickChat } from "./OneClickChat";
import type { OneClickChatProps } from "./types";

type Handle = { destroy: () => void };

function init(options: OneClickChatProps & { target?: string | HTMLElement }): Handle {
  const { target, ...props } = options;
  let host: HTMLElement;
  if (target) {
    const el = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
    if (!el) throw new Error(`OneClick RAG: target ${String(target)} not found`);
    host = el;
  } else {
    host = document.createElement("div");
    host.id = "oneclick-rag-widget";
    document.body.appendChild(host);
  }
  const root: Root = createRoot(host);
  root.render(<OneClickChat {...props} />);
  return {
    destroy() {
      root.unmount();
      if (!target) host.remove();
    },
  };
}

const api = { init, version: "1.0.0" };
(window as unknown as { OneClickRAG: typeof api }).OneClickRAG = api;

// <script src=".../widget.js" data-key="pk_..."></script> starts the widget automatically
const script = document.currentScript as HTMLScriptElement | null;
if (script?.dataset.key) {
  const d = script.dataset;
  const start = () =>
    init({
      apiKey: d.key!,
      baseUrl: d.baseUrl || new URL(script.src).origin,
      mode: (d.mode as OneClickChatProps["mode"]) || "floating",
      theme: (d.theme as OneClickChatProps["theme"]) || "dashboard",
      colorScheme: d.colorScheme as OneClickChatProps["colorScheme"],
      target: d.target,
    });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
}
