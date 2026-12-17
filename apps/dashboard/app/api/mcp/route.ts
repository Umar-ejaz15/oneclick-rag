import { q } from "@/lib/db";
import { matchQa } from "@/lib/features/qa";
import { clientIp, corsHeaders, HttpError, rateLimit } from "@/lib/http";
import { getProjectByPublicKey } from "@/lib/projects";
import { buildMessages, extractiveAnswer, toPublicSources } from "@/lib/rag/answer";
import { getLlm } from "@/lib/rag/llm";
import { retrieve } from "@/lib/rag/retrieve";
import type { ProjectRow } from "@/lib/types";

/**
 * Your knowledge as an MCP server (Model Context Protocol, Streamable HTTP, JSON responses).
 * Add https://your-app/api/mcp?key=pk_... to Claude, Cursor or any MCP client.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const TOOLS = [
  {
    name: "search_knowledge",
    description: "Search this knowledge base and return the most relevant passages with their titles and links.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", description: "What to look for" }, limit: { type: "number", description: "How many passages (1-10, default 5)" } },
      required: ["query"],
    },
  },
  {
    name: "ask",
    description: "Ask a question and get a written answer with numbered citations, using the same Smart router as the website chat.",
    inputSchema: { type: "object", properties: { question: { type: "string" } }, required: ["question"] },
  },
  {
    name: "list_documents",
    description: "List the documents in this knowledge base.",
    inputSchema: { type: "object", properties: {} },
  },
];

const text = (t: string) => ({ content: [{ type: "text", text: t }] });

async function callTool(project: ProjectRow, name: string, args: Record<string, unknown>) {
  const scope = { projectId: project.id, conversationId: null };
  if (name === "search_knowledge") {
    const query = String(args.query ?? "").trim();
    if (!query) throw new HttpError(400, "query is required");
    const limit = Math.min(10, Math.max(1, Number(args.limit) || 5));
    const r = await retrieve({ ...project, settings: { ...project.settings, retrieval: { ...project.settings.retrieval, topK: limit } } }, scope, query, { llm: null, history: [], strategy: "hybrid" });
    if (!r.contexts.length) return text("Nothing relevant was found.");
    return text(
      r.contexts
        .slice(0, limit)
        .map((c, i) => `[${i + 1}] ${c.title}${c.section ? ` > ${c.section}` : ""}${c.url ? `\n${c.url}` : ""}\n${c.text.slice(0, 1500)}`)
        .join("\n\n---\n\n"),
    );
  }
  if (name === "ask") {
    const question = String(args.question ?? "").trim();
    if (!question) throw new HttpError(400, "question is required");
    const saved = await matchQa(project, question);
    if (saved) return text(saved.answer);
    const llm = await getLlm(project.settings.llm);
    const r = await retrieve(project, scope, question, { llm, history: [] });
    const answer = llm ? await llm.complete(buildMessages(project, question, r.contexts, []), { maxTokens: 800 }) : extractiveAnswer(project, question, r.contexts);
    const sources = toPublicSources(r.contexts, question)
      .map((s) => `[${s.index}] ${s.title}${s.section ? ` > ${s.section}` : ""}${s.url ? ` (${s.url})` : ""}`)
      .join("\n");
    return text(`${answer}\n\nSources (${r.label}):\n${sources || "none"}`);
  }
  if (name === "list_documents") {
    const docs = await q<{ title: string; url: string | null; source: string }>(
      "select d.title, d.url, s.name as source from documents d join sources s on s.id=d.source_id where d.project_id=$1 and s.conversation_id is null order by s.name, d.title limit 500",
      [project.id],
    );
    return text(docs.length ? docs.map((d) => `- ${d.title}${d.url ? ` (${d.url})` : ""} [${d.source}]`).join("\n") : "No documents yet.");
  }
  throw new HttpError(404, `Unknown tool: ${name}`);
}

async function handle(project: ProjectRow, msg: Rpc) {
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: msg.id ?? null, result });
  const fail = (code: number, message: string) => ({ jsonrpc: "2.0", id: msg.id ?? null, error: { code, message } });
  try {
    switch (msg.method) {
      case "initialize":
        return ok({
          protocolVersion: (msg.params?.protocolVersion as string) || "2025-06-18",
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: `oneclick-rag:${project.name}`, version: "1.3.0" },
          instructions: `Knowledge base for "${project.name}". Use search_knowledge for passages, ask for a cited answer.`,
        });
      case "ping":
        return ok({});
      case "tools/list":
        return ok({ tools: TOOLS });
      case "tools/call": {
        const name = String(msg.params?.name ?? "");
        const args = (msg.params?.arguments as Record<string, unknown>) ?? {};
        try {
          return ok(await callTool(project, name, args));
        } catch (e) {
          return ok({ ...text((e as Error).message), isError: true });
        }
      }
      default:
        return msg.id === undefined ? null : fail(-32601, `Method not found: ${msg.method}`);
    }
  } catch (e) {
    return fail(-32603, (e as Error).message);
  }
}

function keyFrom(req: Request) {
  const auth = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return new URL(req.url).searchParams.get("key") || req.headers.get("x-api-key") || auth;
}

export async function POST(req: Request) {
  const headers = { ...corsHeaders(req.headers.get("origin")), "access-control-allow-headers": "content-type, x-api-key, authorization, mcp-session-id, mcp-protocol-version" };
  const key = keyFrom(req);
  const project = key.startsWith("pk_") ? await getProjectByPublicKey(key) : null;
  if (!project) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Add ?key=pk_... (your project's public key) to the MCP URL" } }, { status: 401, headers });
  if (!project.settings.integrations.mcpEnabled) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "The MCP server is turned off for this project" } }, { status: 403, headers });
  try {
    rateLimit(`mcp:${project.id}:${clientIp(req)}`, Math.max(30, project.settings.security.rateLimitPerMinute));
  } catch (e) {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32000, message: (e as Error).message } }, { status: 429, headers });
  }
  const body = (await req.json().catch(() => null)) as Rpc | Rpc[] | null;
  if (!body) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400, headers });
  const list = Array.isArray(body) ? body : [body];
  const out = (await Promise.all(list.map((m) => handle(project, m)))).filter(Boolean);
  if (!out.length) return new Response(null, { status: 202, headers });
  return Response.json(Array.isArray(body) ? out : out[0], { headers });
}

export async function GET(req: Request) {
  return new Response("This MCP server answers POST requests only (Streamable HTTP, JSON responses).", { status: 405, headers: { allow: "POST, OPTIONS", ...corsHeaders(req.headers.get("origin")) } });
}

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: { ...corsHeaders(req.headers.get("origin")), "access-control-allow-headers": "content-type, x-api-key, authorization, mcp-session-id, mcp-protocol-version" } });
}
