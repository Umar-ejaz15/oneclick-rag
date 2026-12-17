// Copies the script-tag build of @oneclick-rag/react to public/widget.js so it is served as a static file
import { copyFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const src = join(dirname(require.resolve("@oneclick-rag/react/package.json")), "dist", "widget.global.js");
if (!existsSync(src)) {
  console.warn("[oneclick-rag] widget.global.js not built yet; run npm install at the repo root");
  process.exit(0);
}
copyFileSync(src, "public/widget.js");
console.log("[oneclick-rag] public/widget.js updated");
