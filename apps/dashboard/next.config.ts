import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@electric-sql/pglite",
    "@electric-sql/pglite-pgvector",
    "@huggingface/transformers",
    "onnxruntime-node",
    "sharp",
    "pg",
    "@neondatabase/serverless",
    "mysql2",
    "mongodb",
    "unpdf",
    "mammoth",
  ],
  devIndicators: false,
  // The local embedding model's runtime (~290 MB) is over Vercel's function size limit.
  // On Vercel, projects use Lite or an embedding API instead.
  ...(process.env.VERCEL
    ? {
        outputFileTracingExcludes: {
          "*": ["**/onnxruntime-node/**", "**/onnxruntime-web/**", "**/@huggingface/transformers/**", "**/sharp/**", "**/@img/**"],
        },
      }
    : {}),
};

export default nextConfig;
