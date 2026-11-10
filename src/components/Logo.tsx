import { cn } from "@/lib/utils";

/**
 * KasaneLIVE brand mark — a near-black rounded square holding a white block
 * with a signal-orange block on its corner ("picture in picture" signage).
 */
export function Mark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block shrink-0 overflow-hidden rounded-lg bg-[#0A0A0A]",
        className,
      )}
    >
      <span className="absolute left-[27%] top-[27%] h-[41.3%] w-[41.3%] bg-white" />
      <span className="absolute left-[58%] top-[58%] h-[16.5%] w-[16.5%] bg-signal" />
    </span>
  );
}

/** KasaneLIVE wordmark with the orange "live" dot. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex select-none items-baseline", className)}>
      <span className="font-semibold uppercase tracking-[0.25em]">Kasane</span>
      <span className="font-light uppercase tracking-[0.25em]">LIVE</span>
      <span
        aria-hidden
        className="ml-[0.35em] inline-block size-[0.32em] translate-y-[-0.5em] rounded-full bg-signal"
      />
    </span>
  );
}
