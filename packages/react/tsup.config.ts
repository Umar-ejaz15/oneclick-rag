import { mkdirSync, writeFileSync } from "node:fs";
import { defineConfig } from "tsup";
import { baseCss } from "./src/styles";

export default defineConfig([
  {
    entry: { index: "src/index.ts", core: "src/core.ts" },
    format: ["esm", "cjs"],
    dts: true,
    sourcemap: true,
    clean: false,
    target: "es2020",
    external: ["react", "react-dom", "react/jsx-runtime"],
    banner: { js: '"use client";' },
    async onSuccess() {
      mkdirSync("dist", { recursive: true });
      writeFileSync("dist/styles.css", baseCss.trim() + "\n");
    },
  },
  {
    entry: { widget: "src/embed.tsx" },
    format: ["iife"],
    minify: true,
    clean: false,
    platform: "browser",
    target: "es2019",
    noExternal: [/.*/],
    define: { "process.env.NODE_ENV": '"production"' },
  },
]);
