/** The mark: an interchange. Two lines meet at a station ring. */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#FFC72C" />
      <path d="M4 22h9l6-12h9" fill="none" stroke="#1D1D1B" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="5.2" fill="#FFC72C" stroke="#1D1D1B" strokeWidth="3.2" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <Logo />
      <span className="text-[18px] font-extrabold tracking-[-0.02em]">OneClick RAG</span>
    </span>
  );
}
