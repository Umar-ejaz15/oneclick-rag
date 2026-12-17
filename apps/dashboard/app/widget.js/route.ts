import fs from "node:fs/promises";
import path from "node:path";

let cached: string | null = null;

const candidates = () => {
  const cwd = /* turbopackIgnore: true */ process.cwd();
  return [
    path.join(cwd, "node_modules", "@oneclick-rag", "react", "dist", "widget.global.js"),
    path.join(cwd, "..", "..", "node_modules", "@oneclick-rag", "react", "dist", "widget.global.js"),
    path.join(cwd, "..", "..", "packages", "react", "dist", "widget.global.js"),
  ];
};

/** Serves the script-tag build of @oneclick-rag/react */
export async function GET() {
  if (!cached || process.env.NODE_ENV !== "production") {
    for (const file of candidates()) {
      try {
        cached = await fs.readFile(file, "utf8");
        break;
      } catch {
        /* try the next location */
      }
    }
  }
  if (!cached) return new Response("// widget.js not built yet: run npm install (it builds packages/react)", { status: 404, headers: { "content-type": "application/javascript" } });
  return new Response(cached, {
    headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" },
  });
}
