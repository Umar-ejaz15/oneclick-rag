import { LINES, type LineId } from "@/lib/lines";

/**
 * The network: a question enters at the left, the Smart router (an interchange)
 * sends it down one line, and every line ends at a cited answer.
 * The travelled line gets the signal-yellow casing; the others step back.
 */
type Branch = { id: LineId; d: string; len: number; stations: { x: number; y: number; label: string; below?: boolean }[] };

const BRANCHES: Branch[] = [
  {
    id: "full-context",
    d: "M250 150 L340 60 L810 60 L900 150 L960 150",
    len: 780,
    stations: [{ x: 575, y: 60, label: "Read every document" }],
  },
  {
    id: "tree",
    d: "M250 150 L960 150",
    len: 710,
    stations: [
      { x: 470, y: 150, label: "Read the contents page", below: true },
      { x: 690, y: 150, label: "Open chosen sections", below: true },
    ],
  },
  {
    id: "hybrid",
    d: "M250 150 L340 240 L810 240 L900 150 L960 150",
    len: 780,
    stations: [
      { x: 420, y: 240, label: "Rewrite question", below: true },
      { x: 575, y: 240, label: "Vectors + keywords", below: true },
      { x: 730, y: 240, label: "Fuse rankings", below: true },
    ],
  },
];

const map = (id: string | null) => (id === "vector" || id === "keyword" ? "hybrid" : id);

export function RouteMap({ active, runKey = 0, className }: { active?: string | null; runKey?: number; className?: string }) {
  const travelled = map(active ?? null);
  return (
    <svg viewBox="0 0 1000 300" className={className} role="img" aria-label={travelled ? `The question took the ${LINES[travelled as LineId]?.name ?? ""} line` : "Map of the three retrieval lines"}>
      {/* trunk: question to router */}
      <path d="M44 150 L250 150" stroke="var(--foreground)" strokeWidth="10" strokeLinecap="round" fill="none" />
      {BRANCHES.map((b) => {
        const l = LINES[b.id];
        const on = !travelled || travelled === b.id;
        return (
          <g key={b.id} style={{ opacity: on ? 1 : 0.18, transition: "opacity .5s cubic-bezier(.16,1,.3,1)" }}>
            {travelled === b.id && (
              <path
                key={`cas-${runKey}`}
                d={b.d}
                stroke="var(--signal)"
                strokeWidth="22"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                style={{ strokeDasharray: b.len, ["--len" as string]: b.len, animation: "travel 1.1s cubic-bezier(.16,1,.3,1) both" }}
              />
            )}
            <path d={b.d} stroke={l.color} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={l.dash || undefined} fill="none" />
            {b.stations.map((s) => (
              <g key={s.label}>
                <circle cx={s.x} cy={s.y} r="8" fill="var(--card)" stroke="var(--foreground)" strokeWidth="4" />
                <text x={s.x} y={s.below ? s.y + 32 : s.y - 20} textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--foreground)">
                  {s.label}
                </text>
              </g>
            ))}
          </g>
        );
      })}
      {/* line name labels near the junction */}
      <LineLabel x={318} y={40} id="full-context" />
      <LineLabel x={300} y={130} id="tree" />
      <LineLabel x={372} y={222} id="hybrid" />

      {/* termini */}
      <rect x="22" y="128" width="12" height="44" rx="3" fill="var(--foreground)" />
      <text x="28" y="200" textAnchor="start" fontSize="15" fontWeight="700" fill="var(--foreground)">Your question</text>
      <rect x="958" y="128" width="12" height="44" rx="3" fill="var(--foreground)" />
      <text x="972" y="200" textAnchor="end" fontSize="15" fontWeight="700" fill="var(--foreground)">Cited answer</text>

      {/* the interchange */}
      <circle cx="250" cy="150" r="22" fill={travelled ? "var(--signal)" : "var(--card)"} stroke="var(--foreground)" strokeWidth="6" style={{ transition: "fill .4s" }} />
      <text x="236" y="202" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--foreground)">Smart router</text>
    </svg>
  );
}

function LineLabel({ x, y, id }: { x: number; y: number; id: LineId }) {
  const l = LINES[id];
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cx="0" cy="-5" r="11" fill={l.color} />
      <text x="0" y="0" textAnchor="middle" fontSize="13" fontWeight="800" fill={l.ink}>{l.letter}</text>
      <text x="18" y="0" fontSize="14" fontWeight="700" fill="var(--foreground)">{l.name}</text>
    </g>
  );
}
