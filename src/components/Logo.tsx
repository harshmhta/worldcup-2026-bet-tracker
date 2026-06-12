// Original "Golazo" wordmark + a generic football/pitch mark. Deliberately NOT
// the FIFA emblem or trophy — just a soccer ball + the three host-nation colors
// as a thin underline, which are unprotectable generic elements.

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <BallMark />
      {!compact && (
        <div className="leading-none">
          <div className="font-display text-2xl tracking-wide text-ink">
            GOL<span className="text-gold">AZO</span>
          </div>
          <div className="mt-0.5 flex items-center gap-1">
            <span className="font-head text-[10px] uppercase tracking-[0.25em] text-muted">
              North America
            </span>
            <span className="font-head text-[10px] font-bold tracking-widest text-pitch-bright">
              &apos;26
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function BallMark() {
  // A simple, original soccer-ball glyph — generic sport iconography, no marks.
  return (
    <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-pitch shadow-glow">
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#0A0E14" stroke="#F5F7FA" strokeWidth="1.2" />
        <path
          d="M12 6.5l3.2 2.3-1.2 3.8h-4l-1.2-3.8L12 6.5z"
          fill="#F5F7FA"
        />
        <path
          d="M12 6.5V4M15.2 8.8l2.2-1M13.9 12.6l1.4 2.1M10.1 12.6l-1.4 2.1M8.8 8.8l-2.2-1"
          stroke="#43B649"
          strokeWidth="1"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
