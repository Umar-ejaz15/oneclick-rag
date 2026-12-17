"use client";

import {
  BarChart3,
  BookOpen,
  FlaskConical,
  Inbox,
  LineChart,
  Plug,
  UserRound,
  ChevronsUpDown,
  Code2,
  FolderPlus,
  LogOut,
  Menu,
    Moon,
  Palette,
  Settings,
  Sun,
  TestTubeDiagonal,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Wordmark } from "./logo";
import { cn } from "./ui";

type Props = { user: { email: string; name: string }; projects: { id: string; name: string }[] };

const groups = [
  {
    label: "Build",
    items: [
      { href: "", label: "Overview", icon: BarChart3 },
      { href: "/knowledge", label: "Knowledge", icon: BookOpen },
      { href: "/playground", label: "Playground", icon: TestTubeDiagonal },
      { href: "/evaluate", label: "Evaluate", icon: FlaskConical },
    ],
  },
  {
    label: "Ship",
    items: [
      { href: "/appearance", label: "Appearance", icon: Palette },
      { href: "/install", label: "Install", icon: Code2 },
      { href: "/integrations", label: "Integrations", icon: Plug },
    ],
  },
  {
    label: "Learn",
    items: [
      { href: "/conversations", label: "Inbox", icon: Inbox },
      { href: "/insights", label: "Insights", icon: LineChart },
      { href: "/leads", label: "Leads", icon: UserRound },
    ],
  },
];

export function Sidebar({ user, projects }: Props) {
  const pathname = usePathname();
  const params = useParams<{ projectId?: string }>();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const pid = params.projectId;
  const base = pid ? `/dashboard/${pid}` : null;

  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  useEffect(() => setOpen(false), [pathname]);

  // Conversations waiting for a person, shown as a count on Inbox
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    if (!pid) return;
    let alive = true;
    const load = () =>
      api<{ counts: { human?: number } }>(`/api/projects/${pid}/conversations?filter=human`)
        .then((r) => alive && setWaiting(r.counts.human ?? 0))
        .catch(() => {});
    load();
    const t = setInterval(load, 20000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [pid, pathname]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("ocr-dash-theme", next ? "dark" : "light");
    } catch {}
  };

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const nav = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-5 pt-6">
        <Link href="/dashboard" className="text-sign-foreground"><Wordmark /></Link>
        <button className="text-sign-foreground lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
      </div>

      <div className="px-3">
        <label className="relative block">
          <span className="sr-only">Project</span>
          <select
            value={pid ?? ""}
            onChange={(e) => router.push(e.target.value ? `/dashboard/${e.target.value}` : "/dashboard")}
            className="h-11 w-full cursor-pointer appearance-none rounded-[6px] border border-white/15 bg-white/5 pl-3 pr-9 text-sm font-bold text-sign-foreground outline-none focus:border-signal [&>option]:text-foreground"
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <ChevronsUpDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-sign-foreground/60" />
        </label>
      </div>

      <nav className="mt-6 flex-1 overflow-y-auto px-5" aria-label="Project">
        {base ? (
          groups.map((g, gi) => (
            <div key={g.label} className="relative">
              <p className="mb-1 ml-8 text-[12px] font-bold text-sign-foreground/55">{g.label}</p>
              <ul className="relative">
                {g.items.map((it, i) => {
                  const href = base + it.href;
                  const active = it.href === "" ? pathname === base : pathname.startsWith(href);
                  const last = gi === groups.length - 1 && i === g.items.length - 1;
                  return (
                    <li key={it.label} className="relative">
                      {!last && <span aria-hidden="true" className="absolute left-[9px] top-[22px] h-[calc(100%+4px)] w-[5px] bg-sign-foreground/25" style={i === g.items.length - 1 ? { height: "calc(100% + 26px)" } : undefined} />}
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center gap-3.5 py-[6px] text-[14.5px] font-semibold transition-colors",
                          active ? "text-sign-foreground" : "text-sign-foreground/70 hover:text-sign-foreground",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "relative z-10 grid h-[23px] w-[23px] shrink-0 place-items-center rounded-full border-[4px] transition-colors",
                            active ? "border-signal bg-sign" : "border-sign-foreground/40 bg-sign group-hover:border-sign-foreground/80",
                          )}
                        >
                          {active && <span className="h-[7px] w-[7px] rounded-full bg-signal" />}
                        </span>
                        <span className={cn(active && "rounded-[4px] bg-signal px-1.5 py-0.5 text-signal-ink")}>{it.label}</span>
                        {it.href === "/conversations" && waiting > 0 && (
                          <span className="ml-auto rounded-full bg-signal px-2 py-0.5 text-[11.5px] font-extrabold text-signal-ink" aria-label={`${waiting} waiting for a person`}>
                            {waiting}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {gi < groups.length - 1 && <div className="h-4" />}
            </div>
          ))
        ) : (
          <Link href="/dashboard?new=1" className="flex items-center gap-3 py-2 text-[15px] font-semibold text-sign-foreground/75 hover:text-sign-foreground">
            <FolderPlus className="h-[18px] w-[18px]" /> New project
          </Link>
        )}
      </nav>

      <div className="space-y-1 border-t border-white/10 p-3">
        {base && (
          <Link
            href={`${base}/settings`}
            className={cn(
              "flex items-center gap-3 rounded-[6px] px-3 py-2 text-[14px] font-semibold transition",
              pathname.startsWith(`${base}/settings`) ? "bg-signal text-signal-ink" : "text-sign-foreground/70 hover:bg-white/5 hover:text-sign-foreground",
            )}
          >
            <Settings className="h-[17px] w-[17px]" /> Settings
          </Link>
        )}
        <div className="flex items-center gap-2 px-3 pt-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-sign-foreground">{user.name || user.email.split("@")[0]}</p>
            <p className="truncate text-[12px] text-sign-foreground/60">{user.email}</p>
          </div>
          <button onClick={toggleTheme} className="grid h-8 w-8 place-items-center rounded-lg text-sign-foreground/70 hover:bg-white/10 hover:text-sign-foreground" aria-label={dark ? "Use light mode" : "Use dark mode"}>
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button onClick={logout} className="grid h-8 w-8 place-items-center rounded-lg text-sign-foreground/70 hover:bg-white/10 hover:text-sign-foreground" aria-label="Log out">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between bg-sign px-4 text-sign-foreground lg:hidden">
        <Link href="/dashboard"><Wordmark /></Link>
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/10"><Menu className="h-5 w-5" /></button>
      </header>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] bg-sign lg:block">{nav}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[270px] bg-sign shadow-xl">{nav}</aside>
        </div>
      )}
    </>
  );
}
