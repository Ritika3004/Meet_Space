import { cn } from "../../lib/cn";

/**
 * Brand mark: three time-slot bars that interlock like a booked schedule,
 * plus a coral "now" dot — the moment people meet. Bars slide in on load and
 * shift on hover (disabled under prefers-reduced-motion; see index.css).
 */
export function LogoMark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  const c = inverted
    ? { a: "rgba(255,255,255,0.55)", b: "#ffffff", c: "rgba(255,255,255,0.8)", dot: "#fdba74" }
    : { a: "#67e8f9", b: "#0891b2", c: "#0e7490", dot: "#f97316" };
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("ms-logo size-10 shrink-0 overflow-visible", className)}>
      <rect className="ms-bar ms-bar-1" x="3" y="4.5" width="15" height="6.5" rx="3.25" fill={c.a} />
      <rect className="ms-bar ms-bar-2" x="8" y="12.75" width="21" height="6.5" rx="3.25" fill={c.b} />
      <rect className="ms-bar ms-bar-3" x="3" y="21" width="12" height="6.5" rx="3.25" fill={c.c} />
      <circle className="ms-dot" cx="22.5" cy="24.25" r="3.25" fill={c.dot} />
    </svg>
  );
}

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="ms-logo-lockup inline-flex items-center gap-2">
      <LogoMark inverted={inverted} />
      <span aria-hidden className={cn("text-[1.25rem] font-extrabold leading-none tracking-[-0.035em]", inverted ? "text-white" : "text-fg")}>
        meet
        <span
          className={cn(
            inverted ? "text-white/75" : "bg-gradient-to-r from-[#0e7490] to-[#155e75] bg-clip-text text-transparent dark:from-[#67e8f9] dark:to-[#22d3ee]",
          )}
        >
          space
        </span>
      </span>
      <span className="sr-only">MeetSpace</span>
    </span>
  );
}
