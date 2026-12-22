/**
 * Pure calendar logic (no React): turns a day in the user's time zone into 30-minute slots and
 * answers "where can a selection or a moved booking go?". Kept separate so it is easy to unit test.
 */
import { floorToSlot, MAX_BOOKING_MINUTES, SLOT_MINUTES, type Booking } from "@meetspace/shared";
import { zonedToUtc } from "../../lib/datetime";

export const FIRST_HOUR = 7;
export const SLOT_COUNT = 30; // 07:00 → 22:00
export const MAX_SLOTS = MAX_BOOKING_MINUTES / SLOT_MINUTES;

/** A run of slots [start, end) by index. */
export interface Span { start: number; end: number }

const pad = (n: number) => String(n).padStart(2, "0");
export const slotTime = (i: number) => {
  const mins = FIRST_HOUR * 60 + i * SLOT_MINUTES;
  return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
};

/** SLOT_COUNT + 1 boundaries as UTC instants. Each is converted separately, so DST days stay right. */
export function dayBounds(date: string, timeZone: string): Date[] {
  return Array.from({ length: SLOT_COUNT + 1 }, (_, i) =>
    i === SLOT_COUNT ? zonedToUtc(date, "22:00", timeZone) : zonedToUtc(date, slotTime(i), timeZone),
  );
}

/** The visible part of a booking on this day, or null if it falls outside 07:00–22:00. */
export function spanOf(start: string | Date, end: string | Date, bounds: Date[]): Span | null {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (e <= bounds[0]!.getTime() || s >= bounds[SLOT_COUNT]!.getTime()) return null;
  let a = 0;
  while (a < SLOT_COUNT && bounds[a + 1]!.getTime() <= s) a++;
  let b = SLOT_COUNT;
  while (b > a + 1 && bounds[b - 1]!.getTime() >= e) b--;
  return { start: a, end: b };
}

/** true for every slot that can't be booked: taken by a booking (other than `ignoreId`) or already past. */
export function blockedSlots(bookings: Booking[], bounds: Date[], now: Date, ignoreId?: string): boolean[] {
  const cutoff = floorToSlot(now).getTime();
  const out = bounds.slice(0, SLOT_COUNT).map((b) => b.getTime() < cutoff);
  for (const bk of bookings) {
    if (bk.id === ignoreId) continue;
    const sp = spanOf(bk.start, bk.end, bounds);
    if (sp) for (let i = sp.start; i < sp.end; i++) out[i] = true;
  }
  return out;
}

/** Selection from `anchor` toward `target` (both inclusive), stopping before any blocked slot and at 8 hours. */
export function clampSelection(anchor: number, target: number, blocked: boolean[]): Span {
  if (target >= anchor) {
    let end = anchor + 1;
    while (end <= target && end < SLOT_COUNT && !blocked[end] && end - anchor < MAX_SLOTS) end++;
    return { start: anchor, end };
  }
  let start = anchor;
  while (start > target && start > 0 && !blocked[start - 1] && anchor + 1 - start < MAX_SLOTS) start--;
  return { start, end: anchor + 1 };
}

/** Can a span go here: inside the day, at most 8 hours, and every slot free? */
export function canPlace(span: Span, blocked: boolean[]): boolean {
  if (span.start < 0 || span.end > SLOT_COUNT || span.end <= span.start || span.end - span.start > MAX_SLOTS) return false;
  for (let i = span.start; i < span.end; i++) if (blocked[i]) return false;
  return true;
}

/** "YYYY-MM-DD" ± n days (pure calendar arithmetic, no time zone involved). */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Monday..Sunday of the week containing `date`. */
export function weekOf(date: string): string[] {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Monday = 0
  return Array.from({ length: 7 }, (_, i) => addDays(date, i - dow));
}
