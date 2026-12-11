import { cn } from "@/lib/utils";

/**
 * KasaneLIVE brand mark — twin drills rolled in white and blush on a
 * near-black tile. Keep the geometry in step with public/logo.svg, which
 * generates the app icons.
 */
function Drills({ left, right }: { left: string; right: string }) {
  return (
    <>
      <g
        transform="translate(30 48)"
        fill="none"
        stroke={left}
        strokeWidth="4.2"
        strokeLinecap="round"
      >
        <circle r="11.5" strokeDasharray="52 20" />
        <circle
          r="6.2"
          strokeDasharray="26 13"
          strokeWidth="3.8"
          transform="rotate(140)"
        />
        <circle r="1.8" fill={left} stroke="none" />
      </g>
      <g
        transform="translate(66 48) scale(-1 1)"
        fill="none"
        stroke={right}
        strokeWidth="4.2"
        strokeLinecap="round"
      >
        <circle r="11.5" strokeDasharray="52 20" />
        <circle
          r="6.2"
          strokeDasharray="26 13"
          strokeWidth="3.8"
          transform="rotate(140)"
        />
        <circle r="1.8" fill={right} stroke="none" />
      </g>
    </>
  );
}

export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      aria-hidden
      className={cn("inline-block shrink-0", className)}
    >
      <rect width="96" height="96" rx="18" fill="#0A0A0A" />
      <Drills left="#FFFFFF" right="#E87484" />
    </svg>
  );
}

/** The drills alone, in the current text colour — for decoration. */
export function DrillPair({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" aria-hidden className={className}>
      <Drills left="currentColor" right="currentColor" />
    </svg>
  );
}

/** KasaneLIVE wordmark: italic, with the live half in the signal colour. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex select-none items-baseline gap-[0.3em] font-display italic",
        className,
      )}
    >
      <span className="font-extrabold uppercase tracking-[0.18em]">Kasane</span>
      <span className="font-extrabold uppercase tracking-[0.18em] text-signal">
        LIVE
      </span>
      <span
        aria-hidden
        className="inline-block size-[0.3em] -translate-y-[0.3em] rounded-full bg-blush"
      />
    </span>
  );
}
