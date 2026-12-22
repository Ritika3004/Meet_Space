import { describe, expect, it } from "vitest";
import { setupTestApp } from "./helpers";
import { countWorkdays } from "../src/routes/stats";

const { db, signUp, signUpAdmin, createRoom } = setupTestApp();

describe("usage stats", () => {
  it("is admin-only", async () => {
    const { agent } = await signUp();
    await agent.get("/api/stats/usage?from=2026-12-21T00:00:00Z&to=2026-12-28T00:00:00Z").expect(403);
  });

  it("computes booked hours, utilisation and weekday totals, clipping bookings to the range", async () => {
    const admin = await signUpAdmin();
    const a = await createRoom(admin.agent, { name: "Alpha" });
    await createRoom(admin.agent, { name: "Beta" });
    // Week of Mon 21 Dec 2026 in IST. Insert directly: these dates are in the past relative to "now" checks.
    const ins = (start: string, end: string) =>
      db.query("INSERT INTO bookings (room_id, owner_id, title, attendees, start_time, end_time) VALUES ($1, $2, 'x', 2, $3, $4)", [a.id, admin.user.id, start, end]);
    await ins("2026-12-21T10:00:00+05:30", "2026-12-21T13:00:00+05:30"); // Mon, 3h
    await ins("2026-12-23T09:00:00+05:30", "2026-12-23T18:00:00+05:30"); // Wed, 9h
    await ins("2026-12-20T23:00:00+05:30", "2026-12-21T01:00:00+05:30"); // Sun→Mon, only 1h inside the range

    const from = "2026-12-21T00:00:00+05:30";
    const to = "2026-12-28T00:00:00+05:30";
    const res = await admin.agent.get(`/api/stats/usage?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`).expect(200);

    expect(res.body.workingHoursPerRoom).toBe(45); // 5 weekdays × 9 h
    expect(res.body.rooms).toEqual([
      { roomId: a.id, roomName: "Alpha", bookedHours: 13, utilization: 0.289 },
      expect.objectContaining({ roomName: "Beta", bookedHours: 0, utilization: 0 }),
    ]);
    const byDay = Object.fromEntries(res.body.byWeekday.map((d: { label: string; bookedHours: number }) => [d.label, d.bookedHours]));
    expect(byDay).toMatchObject({ Mon: 4, Wed: 9, Sun: 0 });
  });
});

describe("countWorkdays", () => {
  it("counts Mon–Fri dates in the office time zone", () => {
    expect(countWorkdays(new Date("2026-12-21T00:00:00+05:30"), new Date("2026-12-28T00:00:00+05:30"), "Asia/Kolkata")).toBe(5);
    expect(countWorkdays(new Date("2026-12-26T00:00:00+05:30"), new Date("2026-12-28T00:00:00+05:30"), "Asia/Kolkata")).toBe(0);
  });
});
