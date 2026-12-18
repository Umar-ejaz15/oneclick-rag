import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { HostedChat } from "@/components/hosted-chat";
import { getProjectByPublicKey } from "@/lib/projects";

/**
 * Full-screen chat at /chat/pk_...
 * Open it as a link, a QR code, an <iframe>, or inside a WebView on Android, iOS, Flutter,
 * React Native, Electron, Tauri and browser extensions. Same knowledge, look and Inbox as the website widget.
 */
export const dynamic = "force-dynamic";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };

type Props = { params: Promise<{ key: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key } = await params;
  const project = key.startsWith("pk_") ? await getProjectByPublicKey(key).catch(() => null) : null;
  return { title: project ? `${project.appearance.botName || project.name} · Chat` : "Chat", robots: { index: false } };
}

export default async function Page({ params, searchParams }: Props) {
  const { key } = await params;
  const q = await searchParams;
  if (!key.startsWith("pk_")) notFound();
  const project = await getProjectByPublicKey(key).catch(() => null);
  if (!project) notFound();
  const scheme = q.scheme === "dark" || q.scheme === "light" || q.scheme === "auto" ? q.scheme : undefined;
  return <HostedChat apiKey={key} colorScheme={scheme} theme={q.theme} welcome={q.q} />;
}
