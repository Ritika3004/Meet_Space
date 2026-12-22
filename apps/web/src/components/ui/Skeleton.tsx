import { cn } from "../../lib/cn";

/** Placeholder shape shown while content loads. Hidden from screen readers; announce loading separately. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-control bg-surface-muted", className)} />;
}
