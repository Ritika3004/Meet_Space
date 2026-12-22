import type { ReactNode } from "react";
import { CalendarCheck2, Globe2, ShieldCheck } from "lucide-react";
import { Logo } from "../../components/layout/Logo";

const POINTS = [
  { Icon: CalendarCheck2, title: "Book in three clicks", text: "Pick a time, see what's free, book. No double bookings, ever." },
  { Icon: Globe2, title: "Your time zone, always", text: "Every time is shown where you are, even across daylight saving." },
  { Icon: ShieldCheck, title: "Private by default", text: "Others only see that a room is busy, never what it's for." },
];

/** A decorative mini calendar for the brand panel. */
function PreviewCard() {
  const rows = [
    { room: "Orion", blocks: [[1, 3, true], [5, 7, false]] },
    { room: "Vega", blocks: [[0, 2, false], [3, 6, true]] },
    { room: "Atlas", blocks: [[2, 5, false]] },
  ] as const;
  return (
    <div aria-hidden className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/20 backdrop-blur">
      <div className="mb-3 flex items-center justify-between text-xs text-white/80">
        <span className="font-semibold text-white">Today</span>
        <span>9 AM – 1 PM</span>
      </div>
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.room} className="grid grid-cols-[3.5rem_1fr] items-center gap-2">
            <span className="text-xs font-medium text-white/85">{r.room}</span>
            <div className="relative h-7 rounded-md bg-white/10">
              {r.blocks.map(([s, e, mine], i) => (
                <span key={i} className={`absolute inset-y-1 rounded ${mine ? "bg-white" : "bg-white/35"}`} style={{ left: `${(s / 8) * 100}%`, width: `${((e - s) / 8) * 100}%` }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside aria-label="About MeetSpace" className="relative hidden overflow-hidden bg-brand-gradient p-12 text-white lg:flex lg:flex-col">
        <span aria-hidden className="absolute -right-24 -top-24 size-80 rounded-full bg-white/10 blur-2xl" />
        <span aria-hidden className="absolute -bottom-32 -left-20 size-96 rounded-full bg-black/10 blur-3xl" />
        <div className="relative"><Logo inverted /></div>
        <div className="relative my-auto max-w-md space-y-8 py-10">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">The right room, at the right time.</h2>
          <ul className="space-y-5">
            {POINTS.map(({ Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/15 ring-1 ring-white/25"><Icon aria-hidden className="size-5" /></span>
                <span><span className="block font-semibold">{title}</span><span className="text-sm text-white/90">{text}</span></span>
              </li>
            ))}
          </ul>
          <PreviewCard />
        </div>
      </aside>

      <main id="main" className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[26rem]">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-fg-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-center text-sm text-fg-muted">{footer}</p>
        </div>
      </main>
    </div>
  );
}
