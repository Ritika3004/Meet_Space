import { describe, expect, it } from "vitest";
import { formatRange, nextStart, toDateInput, toTimeInput, tzOffsetMs, zonedToUtc } from "./datetime";

describe("zonedToUtc", () => {
  it("converts India time (UTC+5:30)", () => {
    expect(zonedToUtc("2026-12-24", "15:00", "Asia/Kolkata").toISOString()).toBe("2026-12-24T09:30:00.000Z");
  });
  it("converts London time in winter and summer", () => {
    expect(zonedToUtc("2026-12-24", "15:00", "Europe/London").toISOString()).toBe("2026-12-24T15:00:00.000Z");
    expect(zonedToUtc("2026-07-01", "15:00", "Europe/London").toISOString()).toBe("2026-07-01T14:00:00.000Z");
  });
  it("is correct right after London's clocks go forward", () => {
    // 29 Mar 2026: 01:00 → 02:00. 03:00 local is BST (UTC+1).
    expect(zonedToUtc("2026-03-29", "03:00", "Europe/London").toISOString()).toBe("2026-03-29T02:00:00.000Z");
  });
  it("round-trips with toDateInput / toTimeInput", () => {
    for (const tz of ["Asia/Kolkata", "America/New_York", "Australia/Adelaide", "UTC"]) {
      const d = zonedToUtc("2026-11-01", "09:30", tz);
      expect([toDateInput(d, tz), toTimeInput(d, tz)]).toEqual(["2026-11-01", "09:30"]);
    }
  });
});

describe("formatting", () => {
  it("shows the same instant differently per zone", () => {
    const s = "2026-12-24T09:30:00Z";
    const e = "2026-12-24T10:30:00Z";
    expect(formatRange(s, e, "Asia/Kolkata")).toBe("Thu, Dec 24, 3:00 – 4:00 PM");
    expect(formatRange(s, e, "Europe/London")).toBe("Thu, Dec 24, 9:30 – 10:30 AM");
  });
  it("knows the offset", () => {
    expect(tzOffsetMs(new Date("2026-12-24T00:00:00Z"), "Asia/Kolkata")).toBe(330 * 60_000);
  });
});

describe("nextStart", () => {
  it("rounds up to the next half hour", () => {
    expect(nextStart(new Date("2026-12-24T09:10:00Z"), "Asia/Kolkata")).toEqual({ date: "2026-12-24", time: "15:00" });
  });
  it("moves to 09:00 tomorrow after hours", () => {
    expect(nextStart(new Date("2026-12-24T17:00:00Z"), "Asia/Kolkata")).toEqual({ date: "2026-12-25", time: "09:00" });
  });
  it("uses 09:00 today early in the morning", () => {
    expect(nextStart(new Date("2026-12-24T00:00:00Z"), "Asia/Kolkata")).toEqual({ date: "2026-12-24", time: "09:00" });
  });
});
