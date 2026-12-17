import { lineOf } from "@/lib/lines";
import { cn } from "@/lib/cn";

/** A route bullet: the coloured roundel with the line's letter, like a metro map */
export function LineBullet({ id, size = 22, className }: { id?: string | null; size?: number; className?: string }) {
  const l = lineOf(id);
  return (
    <span
      aria-hidden="true"
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-extrabold leading-none", className)}
      style={{ width: size, height: size, background: l.color, color: l.ink, fontSize: size * 0.52, paddingTop: size * 0.06 }}
    >
      {l.letter}
    </span>
  );
}

/** Bullet plus the line's name */
export function LineTag({ id, label, className }: { id?: string | null; label?: string; className?: string }) {
  const l = lineOf(id);
  return (
    <span className={cn("inline-flex items-center gap-2 text-[13px] font-semibold", className)}>
      <LineBullet id={id} size={20} />
      {label ?? l.name}
    </span>
  );
}

/** A short horizontal sample of the line's stroke, used in legends */
export function LineSample({ id, width = 40 }: { id?: string | null; width?: number }) {
  const l = lineOf(id);
  return (
    <svg width={width} height="8" aria-hidden="true" className="shrink-0">
      <line x1="2" y1="4" x2={width - 2} y2="4" stroke={l.color} strokeWidth="6" strokeLinecap="round" strokeDasharray={l.dash || undefined} />
    </svg>
  );
}
