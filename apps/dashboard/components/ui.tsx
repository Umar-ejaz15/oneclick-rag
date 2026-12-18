"use client";

import { Check, Copy, Loader2, X } from "lucide-react";
import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

import { cn } from "@/lib/cn";

export { cn };

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "signal" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[background,color,border-color,transform] active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
        size === "sm" && "h-8 rounded-lg px-3 text-[13px]",
        size === "md" && "h-10 rounded-[6px] px-4 text-sm",
        size === "lg" && "h-12 rounded-[7px] px-5 text-[15px]",
        size === "icon" && "h-9 w-9 rounded-[6px]",
        variant === "primary" && "bg-primary text-primary-foreground hover:bg-primary/85",
        variant === "signal" && "bg-signal text-signal-ink hover:brightness-95",
        variant === "secondary" && "border border-border bg-card text-foreground hover:border-foreground/25",
        variant === "outline" && "border border-border bg-transparent text-foreground hover:bg-muted",
        variant === "ghost" && "text-muted-foreground hover:bg-muted hover:text-foreground",
        variant === "danger" && "bg-danger text-white hover:brightness-110",
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-10 w-full rounded-[6px] border border-border bg-card px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-foreground focus:ring-[3px] focus:ring-signal/60",
        className,
      )}
      {...rest}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "w-full rounded-[6px] border border-border bg-card px-3 py-2.5 text-sm leading-relaxed text-foreground outline-none transition placeholder:text-muted-foreground focus:border-foreground focus:ring-[3px] focus:ring-signal/60",
        className,
      )}
      {...rest}
    />
  );
});

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-10 w-full cursor-pointer appearance-none rounded-[6px] border border-border bg-card bg-[length:14px] bg-[right_10px_center] bg-no-repeat pl-3 pr-8 text-sm text-foreground outline-none focus:border-foreground focus:ring-[3px] focus:ring-signal/60",
        className,
      )}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2.2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")",
      }}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Field({ label, hint, children, className, htmlFor }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-[13px] font-semibold text-foreground">
        {label}
      </label>
      {children}
      {hint && <p className="text-[12.5px] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-1">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="mt-0.5 block text-[12.5px] leading-snug text-muted-foreground">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn("relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition-colors", checked ? "bg-foreground" : "bg-border")}
      >
        <span className={cn("absolute left-0.5 top-0.5 h-5 w-5 rounded-full shadow transition-transform", checked ? "translate-x-4 bg-signal" : "translate-x-0 bg-white")} />
      </button>
    </label>
  );
}

const statusStyles: Record<string, string> = {
  ready: "bg-mint-soft text-mint",
  processing: "bg-amber-soft text-amber",
  queued: "bg-muted text-muted-foreground",
  error: "bg-danger-soft text-danger",
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary-soft text-foreground",
};

export function Badge({ tone = "neutral", children, className, pulse }: { tone?: keyof typeof statusStyles | string; children: ReactNode; className?: string; pulse?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium", statusStyles[tone] ?? statusStyles.neutral, className)}>
      {pulse && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="font-display text-[34px] leading-[1.05]">{title}</h1>
        {description && <p className="mt-2 max-w-[54ch] text-[15px] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Section({ title, description, children, className, aside }: { title?: ReactNode; description?: ReactNode; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <section className={cn("rounded-[8px] border border-border bg-card", className)}>
      {(title || aside) && (
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div>
            {title && <h2 className="text-[16px] font-bold">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
          </div>
          {aside}
        </div>
      )}
      <div className="p-6">{children}</div>
    </section>
  );
}

export function CopyButton({ text, label, className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition hover:bg-white/10", className)}
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
      aria-label={label ?? "Copy"}
    >
      {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {label && <span>{done ? "Copied" : label}</span>}
    </button>
  );
}

export function Code({ code, lang, className }: { code: string; lang?: string; className?: string }) {
  return (
    <div className={cn("group relative overflow-hidden rounded-[8px] bg-code text-[#f1f1ec]", className)}>
      <div className="flex items-center justify-between border-b border-white/5 px-4 py-2 text-[11.5px] text-white/70">
        <span>{lang ?? "code"}</span>
        <CopyButton text={code} label="Copy" className="text-white/70" />
      </div>
      <pre className="scroll-thin overflow-x-auto px-4 py-3.5 font-mono text-[12.8px] leading-[1.65]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cn(
        "m-auto max-h-[85vh] w-[calc(100%-2rem)] overflow-hidden rounded-[10px] border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-[#0c0e1a]/50 backdrop:backdrop-blur-[2px]",
        wide ? "max-w-3xl" : "max-w-lg",
      )}
    >
      {open && (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="font-display text-xl">{title}</h2>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="scroll-thin overflow-y-auto p-6">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-signal text-signal-ink">{icon}</div>}
      <p className="font-display text-xl">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-4 w-4 animate-spin text-muted-foreground", className)} />;
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div role="radiogroup" className="inline-flex max-w-full flex-wrap rounded-[6px] border border-border bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-[4px] px-3.5 py-1.5 text-[13px] font-semibold transition",
            value === o.value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Added in 1.3 ---------- */

/** Underlined tabs. Keeps the active tab in the URL hash-free state of the caller */
export function Tabs<T extends string>({ value, onChange, tabs, className }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  return (
    <div role="tablist" className={cn("flex gap-6 overflow-x-auto border-b border-border", className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "-mb-px flex shrink-0 items-center gap-2 border-b-[3px] pb-2.5 pt-1 text-[14px] font-semibold transition-colors",
            value === t.value ? "border-signal text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className={cn("rounded-full px-1.5 text-[11.5px] font-bold tabular-nums", value === t.value ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** A headline number with an optional change against the previous period */
export function StatTile({
  label,
  value,
  delta,
  goodWhenUp = true,
  hint,
  children,
}: {
  label: ReactNode;
  value: ReactNode;
  delta?: number | null;
  goodWhenUp?: boolean;
  hint?: ReactNode;
  children?: ReactNode;
}) {
  const showDelta = delta !== undefined && delta !== null && Number.isFinite(delta);
  const good = showDelta && (goodWhenUp ? delta! >= 0 : delta! <= 0);
  return (
    <div className="flex min-w-0 flex-col rounded-[8px] border border-border bg-card px-5 py-4">
      <p className="text-[13px] font-semibold text-muted-foreground">{label}</p>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className="text-[28px] font-extrabold leading-none tracking-tight tabular-nums">{value}</span>
        {showDelta && Math.abs(delta!) >= 0.005 && (
          <span className={cn("text-[12.5px] font-bold tabular-nums", good ? "text-mint" : "text-danger")}>
            {delta! > 0 ? "▲" : "▼"} {Math.abs(Math.round(delta! * 100))}%
          </span>
        )}
      </div>
      {hint && <p className="mt-1 text-[12px] text-muted-foreground">{hint}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/** A thin horizontal bar for a share, 0..1 */
export function Meter({ value, tone = "ink", className, label }: { value: number; tone?: "ink" | "good" | "warn" | "bad"; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} aria-label={label}>
      <div
        className={cn("h-full rounded-full", tone === "ink" && "bg-foreground", tone === "good" && "bg-mint", tone === "warn" && "bg-amber", tone === "bad" && "bg-danger")}
        style={{ width: `${v * 100}%` }}
      />
    </div>
  );
}

/** Grounding score as a small labelled pill */
export function GroundingPill({ value, className }: { value: number | null | undefined; className?: string }) {
  if (value === null || value === undefined) return null;
  const pct = Math.round(value * 100);
  const tone = pct >= 80 ? "ready" : pct >= 50 ? "processing" : "error";
  return (
    <Badge tone={tone} className={className}>
      {pct}% grounded
    </Badge>
  );
}

export const pct = (n: number | null | undefined, digits = 0) => (n === null || n === undefined || !Number.isFinite(n) ? "–" : `${(n * 100).toFixed(digits)}%`);

export function change(now?: number, before?: number) {
  if (now === undefined || before === undefined || !before) return null;
  return (now - before) / before;
}

/** Hides choices most people never need. Defaults are already chosen for them */
export function MoreOptions({ children, label = "More options", className, defaultOpen }: { children: ReactNode; label?: ReactNode; className?: string; defaultOpen?: boolean }) {
  return (
    <details className={cn("group rounded-[6px] border border-border", className)} open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 transition group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        {label}
      </summary>
      <div className="border-t border-border p-4">{children}</div>
    </details>
  );
}
