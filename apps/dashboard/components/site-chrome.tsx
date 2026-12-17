import Link from "next/link";
import { getUser } from "@/lib/auth";
import { Wordmark } from "./logo";

const NAV = [
  { href: "/docs", label: "Docs" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/themes", label: "Themes" },
  { href: "/about", label: "About" },
];

export async function SiteHeader() {
  const user = await getUser();
  const repo = process.env.NEXT_PUBLIC_REPO_URL;
  return (
    <header className="bg-sign text-sign-foreground">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-3 px-5 py-4 sm:px-8">
        <Link href="/" aria-label="OneClick RAG home">
          <Wordmark />
        </Link>
        <nav className="order-3 flex w-full gap-6 overflow-x-auto text-[15px] font-semibold sm:order-none sm:w-auto" aria-label="Site">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap text-sign-foreground/75 hover:text-sign-foreground">
              {n.label}
            </Link>
          ))}
          {repo && (
            <a href={repo} className="whitespace-nowrap text-sign-foreground/75 hover:text-sign-foreground">
              GitHub
            </a>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <Link href="/dashboard" className="rounded-[6px] bg-signal px-4 py-2 text-sm font-bold text-signal-ink hover:brightness-95">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="rounded-[6px] px-3 py-2 text-sm font-semibold text-sign-foreground/80 hover:text-sign-foreground">
                Log in
              </Link>
              <Link href="/signup" className="rounded-[6px] bg-signal px-4 py-2 text-sm font-bold text-signal-ink hover:brightness-95">
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t-[6px] border-signal bg-sign text-sign-foreground">
      <div className="mx-auto grid max-w-[1240px] gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Wordmark />
          <p className="mt-3 max-w-xs text-[14px] text-sign-foreground/65">One Click Smart RAG Framework. A final year project by Umer Ejaz, Swera Ghaffar and Fatima Farooq.</p>
        </div>
        {[
          { h: "Build", l: [["Getting started", "/docs"], ["React component", "/docs/react"], ["Customizing", "/docs/customizing"], ["HTTP API", "/docs/api"]] },
          { h: "Learn", l: [["How it works", "/how-it-works"], ["Themes", "/themes"], ["Changelog", "/changelog"]] },
          { h: "Project", l: [["About", "/about"], ["Privacy", "/privacy"], ["Dashboard", "/dashboard"]] },
        ].map((c) => (
          <div key={c.h}>
            <p className="mb-2 text-[13px] font-bold text-signal">{c.h}</p>
            <ul className="space-y-1.5 text-[14px]">
              {c.l.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="text-sign-foreground/75 hover:text-sign-foreground">{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  );
}
