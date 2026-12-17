"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export async function api<T = unknown>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json: body, ...rest } = init ?? {};
  const res = await fetch(path, {
    ...rest,
    headers: body !== undefined ? { "content-type": "application/json", ...(rest.headers ?? {}) } : rest.headers,
    body: body !== undefined ? JSON.stringify(body) : rest.body,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/api/auth")) window.location.href = "/login";
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

/** Fetch JSON, with optional polling while `poll` returns true */
export function useApi<T>(path: string | null, opts: { poll?: (d: T) => boolean; interval?: number } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pollRef = useRef(opts.poll);
  pollRef.current = opts.poll;

  const load = useCallback(async () => {
    if (!path) return;
    try {
      const d = await api<T>(path);
      setData(d);
      setError(null);
      return d;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    const tick = async () => {
      const d = await load();
      if (alive && d && pollRef.current?.(d)) timer = setTimeout(tick, opts.interval ?? 2000);
    };
    void tick();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [load, opts.interval]);

  const refresh = useCallback(async () => {
    const d = await load();
    if (d && pollRef.current?.(d)) {
      const again = async () => {
        const n = await load();
        if (n && pollRef.current?.(n)) setTimeout(again, opts.interval ?? 2000);
      };
      setTimeout(again, opts.interval ?? 2000);
    }
  }, [load, opts.interval]);

  return { data, error, loading, refresh, setData };
}

export function timeAgo(date: string | number | null | undefined) {
  if (!date) return "never";
  const s = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d ago`;
  return new Date(date).toLocaleDateString();
}

export const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString();
