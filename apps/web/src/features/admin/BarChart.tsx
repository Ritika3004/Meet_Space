import { useId, useState } from "react";
import { cn } from "../../lib/cn";

export interface BarDatum { key: string; label: string; value: number; /** Tooltip / screen-reader text */ detail: string }

/**
 * Single-series horizontal bar chart in plain HTML: one hue (--ms-chart), 20px bars with a 4px rounded
 * data end and a square baseline, recessive gridlines, a hover tooltip on every bar, only the
 * largest value labelled directly, and a table view with every number.
 */
export function BarChart({ title, data, max, format, ticks }: {
  title: string;
  data: BarDatum[];
  max: number;
  format: (v: number) => string;
  ticks: number[];
}) {
  const [showTable, setShowTable] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const titleId = useId();
  const top = data.reduce<BarDatum | null>((m, d) => (d.value > (m?.value ?? 0) ? d : m), null);
  const pct = (v: number) => (max > 0 ? Math.min(100, (v / max) * 100) : 0);

  return (
    <figure aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <figcaption id={titleId} className="text-sm font-semibold">{title}</figcaption>
        <button type="button" aria-expanded={showTable} onClick={() => setShowTable((v) => !v)} className="text-xs font-medium text-primary hover:underline">
          {showTable ? "Show chart" : "Show as table"}
        </button>
      </div>

      {showTable ? (
        <table className="w-full text-sm">
          <caption className="sr-only">{title}</caption>
          <thead><tr className="text-left text-fg-muted"><th scope="col" className="py-1 font-medium">Name</th><th scope="col" className="py-1 text-right font-medium">Value</th></tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key} className="border-t border-border"><th scope="row" className="py-1.5 text-left font-normal">{d.label}</th><td className="py-1.5 text-right tabular-nums">{d.detail}</td></tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="grid grid-cols-[minmax(5rem,8rem)_1fr] gap-x-3 pr-10">
          <div />
          <div className="relative h-5 text-[11px] text-fg-muted" aria-hidden>
            {ticks.map((t) => (
              <span key={t} className="absolute -translate-x-1/2 whitespace-nowrap first:translate-x-0" style={{ left: `${pct(t)}%` }}>{format(t)}</span>
            ))}
          </div>
          <ul className="contents">
            {data.map((d) => (
              <li key={d.key} className="contents">
                <span className="truncate py-1.5 text-sm text-fg-muted">{d.label}</span>
                {/* Not a tab stop: screen readers read the label, and keyboard users get every number from "Show as table". */}
                <div
                  role="img"
                  aria-label={`${d.label}: ${d.detail}`}
                  onMouseEnter={() => setHover(d.key)}
                  onMouseLeave={() => setHover(null)}
                  className="relative flex items-center py-1.5"
                >
                  {/* recessive gridlines */}
                  {ticks.map((t) => (
                    <span key={t} aria-hidden className="absolute inset-y-0 w-px bg-border" style={{ left: `${pct(t)}%` }} />
                  ))}
                  <span
                    aria-hidden
                    className={cn("relative h-5 rounded-r-[4px] bg-chart transition-opacity", hover && hover !== d.key && "opacity-50")}
                    style={{ width: `${pct(d.value)}%`, minWidth: d.value > 0 ? 2 : 0 }}
                  />
                  {top?.key === d.key && hover !== d.key && (
                    <span aria-hidden className="relative ml-2 whitespace-nowrap text-xs font-semibold tabular-nums text-fg">{format(d.value)}</span>
                  )}
                  {hover === d.key && (
                    <span role="tooltip" className="absolute left-2 top-full z-10 mt-1 whitespace-nowrap rounded-control border border-border bg-surface px-2 py-1 text-xs text-fg shadow-lg">
                      <strong>{d.label}</strong> · {d.detail}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </figure>
  );
}
