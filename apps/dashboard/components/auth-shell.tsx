import Link from "next/link";
import { LineBullet } from "./line";
import { Wordmark } from "./logo";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="w-fit"><Wordmark /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="font-display text-[36px] leading-[1.05]">{title}</h1>
          <p className="mb-8 mt-2 text-muted-foreground">{subtitle}</p>
          {children}
        </div>
      </div>
      <aside className="hidden flex-col justify-center bg-sign px-14 text-sign-foreground lg:flex">
        <p className="text-[13px] font-bold text-signal">Last answer</p>
        <p className="mt-3 max-w-[22ch] text-[34px] font-extrabold leading-[1.1] tracking-[-0.02em]">
          Unopened bags can be returned within <span className="rounded-[3px] bg-signal px-1 text-signal-ink [box-decoration-break:clone]">30 days of delivery for a full refund</span>.
        </p>
        <ol className="relative mt-10 max-w-md space-y-4">
          <span aria-hidden="true" className="absolute bottom-2 left-[10px] top-2 w-[5px] bg-[#00843D]" />
          {[
            ["Your question", "Can I return an opened bag?"],
            ["Smart router", "Too long to read whole: take the tree line"],
            ["Contents page", "Returns and refunds › Opened bags"],
          ].map(([k, v], i) => (
            <li key={k} className="relative flex gap-4">
              {i === 1 ? <LineBullet id="tree" size={25} className="relative z-10" /> : <span aria-hidden="true" className="relative z-10 mt-0.5 h-[25px] w-[25px] shrink-0 rounded-full border-[5px] border-sign-foreground bg-sign" />}
              <span>
                <span className="block text-[13px] font-bold text-sign-foreground/60">{k}</span>
                <span className="text-[15px] font-semibold">{v}</span>
              </span>
            </li>
          ))}
        </ol>
      </aside>
    </main>
  );
}
