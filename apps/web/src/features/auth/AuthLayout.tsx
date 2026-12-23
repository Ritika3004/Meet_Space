import { useEffect, useState, type ReactNode } from "react";
import { CalendarCheck2, Globe2, ShieldCheck } from "lucide-react";
import { Logo } from "../../components/layout/Logo";
import { cn } from "../../lib/cn";

const POINTS = [
  { Icon: CalendarCheck2, text: "No double bookings" },
  { Icon: Globe2, text: "Your time zone" },
  { Icon: ShieldCheck, text: "Private by default" },
];

/* A floor plan: each room sits on a 6x4 grid like a real office layout, with a made-up day of bookings (hours, 24h). */
const ROOMS = [
  { name: "Andromeda", seats: 8, area: "col-span-3 row-span-2", busy: [[9, 10.5], [13, 15], [16.5, 18]] },
  { name: "Orion", seats: 4, area: "col-span-3", busy: [[8.5, 9.5], [11, 12], [14, 14.5], [17, 18.5]] },
  { name: "Lyra", seats: 6, area: "col-span-3", busy: [[10, 11.5], [15, 16.5]] },
  { name: "Vega", seats: 12, area: "col-span-2 row-span-2", busy: [[9.5, 12], [14, 17]] },
  { name: "Atlas", seats: 20, area: "col-span-4", busy: [[10, 12.5], [16, 17.5]] },
  { name: "Nova", seats: 2, area: "col-span-2", busy: [[8, 9], [10.5, 11], [12, 13], [15.5, 16], [18, 19]] },
  { name: "Polaris", seats: 10, area: "col-span-2", busy: [[9, 11], [13.5, 15.5]] },
] as const;

const DAY_START = 8;
const DAY_END = 19;
const STEP = 0.25; // a quarter of an hour per tick
const TICK_MS = 650;
const STATIC_HOUR = 11; // shown when the user prefers reduced motion

const isBusy = (room: (typeof ROOMS)[number], h: number) => room.busy.some(([s, e]) => h >= s && h < e);
const fmtHour = (h: number) => {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`;
};

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** Decorative: replays a working day on one floor, so rooms book up and free up on a believable schedule. */
function LiveFloorPlan() {
  const reduced = useReducedMotion();
  const [hour, setHour] = useState(9);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setHour((h) => (h + STEP >= DAY_END ? DAY_START : h + STEP)), TICK_MS);
    return () => clearInterval(id);
  }, [reduced]);

  const h = reduced ? STATIC_HOUR : hour;
  const busy = ROOMS.map((r) => isBusy(r, h));
  const before = ROOMS.map((r) => isBusy(r, h - STEP));
  const changed = busy.map((b, i) => h > DAY_START && b !== before[i]);
  const event = ROOMS.findIndex((_, i) => changed[i]);
  const free = busy.filter((b) => !b).length;
  const progress = ((h - DAY_START) / (DAY_END - DAY_START)) * 100;

  return (
    <div aria-hidden className="ms-rise rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10 backdrop-blur-sm [animation-delay:150ms]">
      <div className="mb-4 flex items-center justify-between text-xs">
        <span className="flex items-center gap-2 font-semibold text-white">
          <span className="relative flex size-2">
            <span className="ms-ping absolute inset-0 rounded-full bg-orange-400" />
            <span className="relative size-2 rounded-full bg-orange-400" />
          </span>
          Floor 2 · a day in the office
        </span>
        <span className="w-16 text-right font-semibold tabular-nums text-white">{fmtHour(h)}</span>
      </div>

      <div className="grid h-72 grid-cols-6 grid-rows-4 gap-2">
        {ROOMS.map((r, i) => (
          <div
            key={r.name}
            style={{ animationDelay: `${250 + i * 70}ms` }}
            className={cn(
              r.area,
              "relative flex flex-col justify-between overflow-hidden rounded-lg border p-2.5 transition-colors duration-500",
              busy[i] ? "border-orange-300/40 bg-orange-400/15" : "border-cyan-300/40 bg-cyan-300/10",
              "ms-rise",
            )}
          >
            {changed[i] && <span key={h} className="ms-flash pointer-events-none absolute inset-0 rounded-lg" />}
            <span className="truncate text-xs font-semibold text-white">{r.name}</span>
            <span className="flex items-center justify-between gap-1 text-[0.65rem]">
              <span className="text-white/70">{r.seats} seats</span>
              <span className={cn("rounded-full px-1.5 py-px font-semibold transition-colors", busy[i] ? "bg-orange-300 text-orange-950" : "bg-cyan-300 text-cyan-950")}>
                {busy[i] ? "Busy" : "Free"}
              </span>
            </span>
          </div>
        ))}
      </div>

      {/* Day timeline with a moving playhead */}
      <div className="mt-5">
        <div className="relative h-1.5 rounded-full bg-white/10">
          <div className={cn("absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-cyan-400/60 to-cyan-300", h > DAY_START && "transition-[width] duration-[650ms] ease-linear")} style={{ width: `${progress}%` }} />
          <div className={cn("absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_4px_rgb(34_211_238/0.3)]", h > DAY_START && "transition-[left] duration-[650ms] ease-linear")} style={{ left: `${progress}%` }} />
        </div>
        <div className="relative mt-1.5 h-3 text-[0.65rem] text-cyan-100/70">
          {[[8, "8 AM"], [12, "12 PM"], [16, "4 PM"], [19, "7 PM"]].map(([t, label], k, all) => (
            <span
              key={label}
              className={cn("absolute top-0", k === 0 ? "" : k === all.length - 1 ? "-translate-x-full" : "-translate-x-1/2")}
              style={{ left: `${(((t as number) - DAY_START) / (DAY_END - DAY_START)) * 100}%` }}
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-cyan-100/80">
        <span>
          <span className="font-semibold tabular-nums text-white">{free}</span> of {ROOMS.length} rooms free
        </span>
        <span className="truncate pl-3">
          {event >= 0 ? `${ROOMS[event]?.name} ${busy[event] ? "was just booked" : "just freed up"}` : "No double bookings, ever"}
        </span>
      </div>
    </div>
  );
}

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside
        aria-label="About MeetSpace"
        className="ms-auth-panel relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty("--mx", `${e.clientX - box.left}px`);
          e.currentTarget.style.setProperty("--my", `${e.clientY - box.top}px`);
        }}
      >
        <span aria-hidden className="ms-spotlight" />
        <div className="relative"><Logo inverted /></div>
        <div className="relative my-auto max-w-lg space-y-8 py-10">
          <div className="ms-rise space-y-4">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-cyan-200">Meeting rooms, sorted</p>
            <h2 className="text-[2.6rem] font-bold leading-[1.1] tracking-tight">
              See every room.<br />
              <span className="text-cyan-300">Book the free one.</span>
            </h2>
          </div>
          <LiveFloorPlan />
          <ul className="ms-rise flex flex-wrap gap-2 [animation-delay:350ms]">
            {POINTS.map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-sm text-cyan-50 ring-1 ring-white/10">
                <Icon aria-hidden className="size-4 text-cyan-300" />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main id="main" className="ms-auth-main flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="ms-slide w-full max-w-[26rem] rounded-card border border-border bg-surface p-6 shadow-raised sm:p-8">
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
