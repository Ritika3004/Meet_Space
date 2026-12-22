/** Booking rules shared by the API and the web app, so both enforce exactly the same limits. */
export const SLOT_MINUTES = 30;
export const MAX_BOOKING_MINUTES = 8 * 60;
export const MAX_REPEAT_WEEKS = 11;
export const MAX_RANGE_DAYS = 62;

const MINUTE = 60_000;

/** Half-open interval overlap: [aStart, aEnd) and [bStart, bEnd). Back-to-back bookings do not overlap. */
export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart.getTime() < bEnd.getTime() && aEnd.getTime() > bStart.getTime();
}

export function durationMinutes(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / MINUTE;
}

/** True when the instant falls exactly on a 30-minute boundary (in UTC, which also holds for whole- and half-hour offsets). */
export function isSlotAligned(date: Date): boolean {
  return date.getTime() % (SLOT_MINUTES * MINUTE) === 0;
}

/** Start of the 30-minute slot that contains `date`. */
export function floorToSlot(date: Date): Date {
  const size = SLOT_MINUTES * MINUTE;
  return new Date(Math.floor(date.getTime() / size) * size);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * MINUTE);
}

export function addWeeks(date: Date, weeks: number): Date {
  return addMinutes(date, weeks * 7 * 24 * 60);
}

/** Returns a human-readable problem with a booking window, or null when it is valid. */
export function bookingWindowError(start: Date, end: Date): string | null {
  if (end.getTime() <= start.getTime()) return "End time must be after start time.";
  if (!isSlotAligned(start) || !isSlotAligned(end)) return `Times must be on ${SLOT_MINUTES}-minute boundaries.`;
  if (durationMinutes(start, end) > MAX_BOOKING_MINUTES) return `A booking can be at most ${MAX_BOOKING_MINUTES / 60} hours.`;
  return null;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
