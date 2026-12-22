import { describe, expect, it } from "vitest";
import type { Booking } from "@meetspace/shared";
import { addDays, blockedSlots, canPlace, clampSelection, dayBounds, spanOf, weekOf } from "./model";

const bounds = dayBounds("2026-12-24", "Asia/Kolkata");
const iso = (t: string) => `2026-12-24T${t}:00+05:30`;
const bk = (id: string, s: string, e: string) => ({ id, start: new Date(iso(s)).toISOString(), end: new Date(iso(e)).toISOString() }) as Booking;
const NOW_EARLY = new Date("2026-12-23T00:00:00Z");

describe("dayBounds", () => {
  it("covers 07:00–22:00 local in 30 boundaries + 1", () => {
    expect(bounds).toHaveLength(31);
    expect(bounds[0]!.toISOString()).toBe("2026-12-24T01:30:00.000Z");
    expect(bounds[30]!.toISOString()).toBe("2026-12-24T16:30:00.000Z");
  });
  it("stays on local wall-clock times across a DST change", () => {
    const b = dayBounds("2026-03-29", "Europe/London"); // clocks go forward at 01:00
    expect(b[0]!.toISOString()).toBe("2026-03-29T06:00:00.000Z"); // 07:00 BST
  });
});

describe("spanOf", () => {
  it("maps a booking to slot indices", () => expect(spanOf(iso("15:00"), iso("16:00"), bounds)).toEqual({ start: 16, end: 18 }));
  it("clips bookings that start before 07:00", () => expect(spanOf(iso("06:00"), iso("08:00"), bounds)).toEqual({ start: 0, end: 2 }));
  it("ignores bookings outside the day", () => expect(spanOf(iso("05:00"), iso("06:30"), bounds)).toBeNull());
});

describe("blockedSlots", () => {
  it("marks booked and past slots, ignoring the booking being moved", () => {
    const now = new Date(iso("08:10")); // slots before 08:00 are past
    const blocked = blockedSlots([bk("a", "10:00", "11:00"), bk("b", "12:00", "12:30")], bounds, now, "b");
    expect(blocked.slice(0, 3)).toEqual([true, true, false]);
    expect(blocked.slice(6, 9)).toEqual([true, true, false]);
    expect(blocked[10]).toBe(false); // "b" ignored
  });
});

describe("clampSelection", () => {
  const blocked = blockedSlots([bk("a", "10:00", "11:00")], bounds, NOW_EARLY); // slots 6–7 busy
  it("extends forward up to the target", () => expect(clampSelection(2, 4, blocked)).toEqual({ start: 2, end: 5 }));
  it("stops before a busy slot", () => expect(clampSelection(2, 10, blocked)).toEqual({ start: 2, end: 6 }));
  it("extends backward", () => expect(clampSelection(12, 9, blocked)).toEqual({ start: 9, end: 13 }));
  it("never exceeds 8 hours", () => {
    const free = new Array(30).fill(false);
    expect(clampSelection(0, 29, free)).toEqual({ start: 0, end: 16 });
  });
});

describe("canPlace", () => {
  const blocked = blockedSlots([bk("a", "10:00", "11:00")], bounds, NOW_EARLY);
  it("accepts free spans and rejects overlaps or out-of-day spans", () => {
    expect(canPlace({ start: 8, end: 10 }, blocked)).toBe(true);
    expect(canPlace({ start: 5, end: 7 }, blocked)).toBe(false);
    expect(canPlace({ start: 29, end: 31 }, blocked)).toBe(false);
  });
});

describe("dates", () => {
  it("adds days across month ends", () => expect(addDays("2026-12-31", 1)).toBe("2027-01-01"));
  it("finds Monday–Sunday", () => {
    const w = weekOf("2026-12-24"); // a Thursday
    expect([w[0], w[6]]).toEqual(["2026-12-21", "2026-12-27"]);
  });
});
