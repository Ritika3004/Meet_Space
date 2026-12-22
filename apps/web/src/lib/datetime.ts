/**
 * Time-zone helpers. The API stores and returns UTC instants; these convert to and from the
 * user's chosen IANA time zone for display and for date/time inputs. DST-safe, no libraries.
 */
const LOCALE = "en-US";

interface Parts { year: number; month: number; day: number; hour: number; minute: number; second: number }

function partsIn(date: Date, timeZone: string): Parts {
  const fmt = new Intl.DateTimeFormat(LOCALE, {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { year: +p.year!, month: +p.month!, day: +p.day!, hour: +p.hour! % 24, minute: +p.minute!, second: +p.second! };
}

/** How far ahead of UTC the zone is at that instant, in ms (IST → +19 800 000). */
export function tzOffsetMs(date: Date, timeZone: string): number {
  const p = partsIn(date, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(date.getTime() / 1000) * 1000;
}

/** "2026-12-24" + "15:00" as wall-clock time in `timeZone` → the UTC instant. */
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const [h, min] = time.split(":").map(Number) as [number, number];
  const wall = Date.UTC(y, m - 1, d, h, min);
  let t = wall - tzOffsetMs(new Date(wall), timeZone);
  // Second pass fixes times near a DST change, where the offset at the guess differs from the real one.
  const corrected = wall - tzOffsetMs(new Date(t), timeZone);
  if (corrected !== t) t = corrected;
  return new Date(t);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" for the instant, as seen in `timeZone`. */
export function toDateInput(date: Date | string, timeZone: string): string {
  const p = partsIn(new Date(date), timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** "HH:mm" (24 h) for the instant, as seen in `timeZone`. */
export function toTimeInput(date: Date | string, timeZone: string): string {
  const p = partsIn(new Date(date), timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** "Thu, Dec 24" */
export function formatDay(date: Date | string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, weekday: "short", month: "short", day: "numeric" }).format(new Date(date));
}

/** "3:00 PM" */
export function formatTime(date: Date | string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, hour: "numeric", minute: "2-digit" }).format(new Date(date));
}

/** "Thu, Dec 24, 3:00 – 4:00 PM" (collapses shared parts; spans days when needed). */
export function formatRange(start: Date | string, end: Date | string, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat(LOCALE, { timeZone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return fmt.formatRange(new Date(start), new Date(end)).replace(/\u202f/g, " ").replace(/\u2009/g, " ");
}

/** "GMT+5:30" */
export function tzLabel(timeZone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, timeZoneName: "shortOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? timeZone;
}

export const DAY_START = "07:00";
export const LAST_START = "21:30";

/** Start-time choices every 30 minutes from 07:00 to 21:30. */
export const START_TIMES: { value: string; label: string }[] = Array.from({ length: 30 }, (_, i) => {
  const mins = 7 * 60 + i * 30;
  const value = `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
  const label = new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", hour: "numeric", minute: "2-digit" }).format(new Date(Date.UTC(2000, 0, 1, 0, mins)));
  return { value, label: label.replace(/\u202f/g, " ") };
});

export const DURATIONS: { value: number; label: string }[] = [
  { value: 30, label: "30 min" }, { value: 60, label: "1 hour" }, { value: 90, label: "1.5 hours" },
  { value: 120, label: "2 hours" }, { value: 180, label: "3 hours" }, { value: 240, label: "4 hours" },
];

/** The next bookable slot in the user's zone: the next half hour today, or 09:00 tomorrow after hours. */
export function nextStart(now: Date, timeZone: string): { date: string; time: string } {
  const slotMs = 30 * 60_000;
  const next = new Date(Math.ceil(now.getTime() / slotMs) * slotMs);
  const date = toDateInput(next, timeZone);
  const time = toTimeInput(next, timeZone);
  if (time < DAY_START) return { date, time: "09:00" };
  if (time > LAST_START) return { date: toDateInput(new Date(next.getTime() + 12 * 3_600_000), timeZone), time: "09:00" };
  return { date, time };
}
