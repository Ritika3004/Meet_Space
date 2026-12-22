import { describe, expect, it } from "vitest";
import { bookingWindowError, floorToSlot, isSlotAligned, isValidTimeZone, overlaps } from "./time";
import { bookingCreateSchema, roomQuerySchema } from "./schemas";

const d = (s: string) => new Date(s);

describe("overlaps", () => {
  it.each([
    ["identical", "10:00", "11:00", "10:00", "11:00", true],
    ["partial start", "10:00", "11:00", "10:30", "11:30", true],
    ["contained", "10:00", "12:00", "10:30", "11:00", true],
    ["back-to-back after", "10:00", "11:00", "11:00", "12:00", false],
    ["back-to-back before", "10:00", "11:00", "09:00", "10:00", false],
    ["separate", "10:00", "11:00", "13:00", "14:00", false],
  ])("%s", (_n, a1, a2, b1, b2, expected) => {
    const t = (h: string) => d(`2026-12-22T${h}:00Z`);
    expect(overlaps(t(a1), t(a2), t(b1), t(b2))).toBe(expected);
  });

  it("handles bookings across midnight", () => {
    expect(overlaps(d("2026-12-22T23:00:00Z"), d("2026-12-23T01:00:00Z"), d("2026-12-23T00:30:00Z"), d("2026-12-23T02:00:00Z"))).toBe(true);
  });
});

describe("slots", () => {
  it("detects alignment for UTC and IST (+05:30) times", () => {
    expect(isSlotAligned(d("2026-12-22T10:30:00Z"))).toBe(true);
    expect(isSlotAligned(d("2026-12-22T15:00:00+05:30"))).toBe(true);
    expect(isSlotAligned(d("2026-12-22T10:15:00Z"))).toBe(false);
  });
  it("floors to the slot start", () => {
    expect(floorToSlot(d("2026-12-22T10:47:12Z")).toISOString()).toBe("2026-12-22T10:30:00.000Z");
  });
});

describe("bookingWindowError", () => {
  it("accepts a valid window", () => expect(bookingWindowError(d("2026-12-22T10:00:00Z"), d("2026-12-22T11:00:00Z"))).toBeNull());
  it("rejects end before start", () => expect(bookingWindowError(d("2026-12-22T11:00:00Z"), d("2026-12-22T10:00:00Z"))).toMatch(/after/));
  it("rejects misaligned times", () => expect(bookingWindowError(d("2026-12-22T10:10:00Z"), d("2026-12-22T11:00:00Z"))).toMatch(/30-minute/));
  it("rejects bookings longer than 8 hours", () => expect(bookingWindowError(d("2026-12-22T08:00:00Z"), d("2026-12-22T16:30:00Z"))).toMatch(/8 hours/));
});

describe("time zones", () => {
  it("validates IANA names", () => {
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
  it("keeps the same instant across a DST change in London", () => {
    // 29 Mar 2026: clocks go forward at 01:00 UTC. 00:30Z→02:30Z spans the jump but is still 2 real hours.
    const start = d("2026-03-29T00:30:00Z");
    const end = d("2026-03-29T02:30:00Z");
    expect(bookingWindowError(start, end)).toBeNull();
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    expect(fmt.format(start)).toBe("00:30");
    expect(fmt.format(end)).toBe("03:30");
  });
});

describe("schemas", () => {
  const base = { roomId: "4b0c8a5e-6f1d-4c1a-9a43-2b7f3d9e1a10", title: "Sync", attendees: 3, start: "2026-12-22T10:00:00Z", end: "2026-12-22T11:00:00Z" };
  it("parses a booking and defaults repeatWeeks", () => {
    const r = bookingCreateSchema.parse(base);
    expect(r.repeatWeeks).toBe(0);
    expect(r.start).toBeInstanceOf(Date);
  });
  it("reports the window error on 'end'", () => {
    const r = bookingCreateSchema.safeParse({ ...base, end: "2026-12-22T09:00:00Z" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["end"]);
  });
  it("splits and validates equipment filters", () => {
    expect(roomQuerySchema.parse({ equipment: "video,whiteboard" }).equipment).toEqual(["video", "whiteboard"]);
    expect(roomQuerySchema.safeParse({ equipment: "hologram" }).success).toBe(false);
  });
  it("requires from and to together", () => {
    expect(roomQuerySchema.safeParse({ from: "2026-12-22T10:00:00Z" }).success).toBe(false);
  });
});
