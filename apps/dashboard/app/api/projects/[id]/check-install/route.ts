import { handler, HttpError, json, requireProject } from "@/lib/http";

/** Opens the visitor's page and looks for this project's public key, so people know the install worked */
export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { project } = await requireProject((await params).id);
  let { url } = (await req.json().catch(() => ({}))) as { url?: string };
  url = String(url ?? "").trim();
  if (!url) throw new HttpError(400, "Type the address of a page where you added the assistant");
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    throw new HttpError(400, "That address doesn't look right");
  }
  if (/^(localhost|127\.|10\.|192\.168\.)/.test(host)) return json({ ok: false, message: "We can't reach pages on your own computer. Open the page and look for the chat button instead." });
  let html = "";
  try {
    const res = await fetch(url, { headers: { "user-agent": "OneClickRAG-InstallCheck/1.0" }, signal: AbortSignal.timeout(10000) });
    html = (await res.text()).slice(0, 3_000_000);
    if (!res.ok) return json({ ok: false, message: `The page answered ${res.status}. Check the address.` });
  } catch {
    return json({ ok: false, message: "Couldn't open that page. Check the address, or that the site is online." });
  }
  const hasKey = html.includes(project.public_key);
  const hasScript = /widget(\.global)?\.js/.test(html) || html.includes("oneclick");
  const allowed = project.settings.security.allowedDomains;
  const blocked = allowed.length > 0 && !allowed.some((d) => {
    const c = d.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    return c.startsWith("*.") ? host.endsWith(c.slice(1)) : host === c;
  });
  if (hasKey && blocked) return json({ ok: false, message: `Found it, but ${host} isn't in your allowed websites (Settings, Privacy and security), so the chat will refuse to load.` });
  if (hasKey) return json({ ok: true, message: `Installed. ${host} loads this assistant.` });
  if (hasScript) return json({ ok: false, message: "Found a OneClick chat, but with a different key. Copy the key from this page." });
  return json({
    ok: false,
    message: "Not found in the page's HTML. If your site renders the chat with JavaScript (React, Next.js), open the page and look for the chat button; that works too.",
  });
});
