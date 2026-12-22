import { Router } from "express";
import { rangeQuerySchema, type UsageStats } from "@meetspace/shared";
import type { Config } from "../config";
import type { Db } from "../db/pool";

export const WORKDAY_START_HOUR = 9;
export const WORKDAY_END_HOUR = 18;
const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Counts Monday–Friday calendar dates, in the office time zone, that fall within [from, to). */
export function countWorkdays(from: Date, to: Date, timeZone: string): number {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });
  const days = new Set<string>();
  for (let t = from.getTime(); t < to.getTime(); t += 3_600_000) {
    const label = fmt.format(new Date(t));
    if (!/Sat|Sun/.test(label)) days.add(label);
  }
  return days.size;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function statsRouter(db: Db, config: Config) {
  const router = Router();

  /** Room utilisation = booked hours ÷ working hours (Mon–Fri, 09:00–18:00 office time). Bookings are clipped to the range. */
  router.get("/usage", async (req, res) => {
    const { from, to } = rangeQuerySchema.parse(req.query);
    const tz = config.OFFICE_TIME_ZONE;
    const workingHoursPerRoom = countWorkdays(from, to, tz) * (WORKDAY_END_HOUR - WORKDAY_START_HOUR);

    const clipped = `(b.during * tstzrange($1, $2, '[)'))`;
    const [rooms, weekdays] = await Promise.all([
      db.query<{ room_id: string; room_name: string; hours: number }>(
        `SELECT r.id AS room_id, r.name AS room_name,
                COALESCE(SUM(EXTRACT(EPOCH FROM upper(${clipped}) - lower(${clipped}))), 0)::float / 3600 AS hours
         FROM rooms r LEFT JOIN bookings b ON b.room_id = r.id AND b.during && tstzrange($1, $2, '[)')
         GROUP BY r.id ORDER BY r.name`,
        [from, to],
      ),
      db.query<{ weekday: number; hours: number }>(
        `SELECT EXTRACT(ISODOW FROM lower(${clipped}) AT TIME ZONE $3)::int AS weekday,
                SUM(EXTRACT(EPOCH FROM upper(${clipped}) - lower(${clipped})))::float / 3600 AS hours
         FROM bookings b WHERE b.during && tstzrange($1, $2, '[)') GROUP BY 1`,
        [from, to, tz],
      ),
    ]);

    const byDay = new Map(weekdays.rows.map((r) => [r.weekday, r.hours]));
    const body: UsageStats = {
      from: from.toISOString(),
      to: to.toISOString(),
      timeZone: tz,
      workingHoursPerRoom,
      rooms: rooms.rows.map((r) => ({
        roomId: r.room_id,
        roomName: r.room_name,
        bookedHours: round1(r.hours),
        utilization: workingHoursPerRoom ? Math.min(1, Math.round((r.hours / workingHoursPerRoom) * 1000) / 1000) : 0,
      })),
      byWeekday: WEEKDAY_LABELS.map((label, i) => ({ weekday: i + 1, label, bookedHours: round1(byDay.get(i + 1) ?? 0) })),
    };
    res.json(body);
  });

  return router;
}
