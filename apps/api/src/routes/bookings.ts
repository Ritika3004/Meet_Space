import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import {
  addWeeks, bookingCreateSchema, bookingUpdateSchema, floorToSlot, myBookingsQuerySchema, rangeQuerySchema, type User,
} from "@meetspace/shared";
import { type Db, type Queryable, withTransaction } from "../db/pool";
import { AppError, badRequest, bookingConflict, forbidden, notFound } from "../lib/errors";
import { BOOKING_SELECT, toBooking, type BookingRow } from "../lib/mappers";
import { currentUser } from "../middleware/auth";

const idParam = z.object({ id: z.uuid({ error: "Invalid booking id." }) });
const deleteQuery = z.object({ series: z.enum(["true", "false"]).default("false") });

interface RoomCheckRow { capacity: number; blocked: boolean; name: string }

async function checkRoom(db: Queryable, roomId: string, attendees: number) {
  const { rows } = await db.query<RoomCheckRow>("SELECT capacity, blocked, name FROM rooms WHERE id = $1", [roomId]);
  const room = rows[0];
  if (!room) throw notFound("Room");
  if (room.blocked) throw new AppError(409, "ROOM_BLOCKED", `${room.name} is closed for maintenance.`);
  if (attendees > room.capacity) {
    throw badRequest(`${room.name} fits ${room.capacity} people.`, [{ path: "attendees", message: `${room.name} fits ${room.capacity} people.` }]);
  }
}

/** Bookings may start in the current 30-minute slot, but not earlier. */
function checkNotPast(start: Date) {
  if (start < floorToSlot(new Date())) throw badRequest("You can't book a time in the past.", [{ path: "start", message: "This time has already passed." }]);
}

async function findConflicts(db: Queryable, roomId: string, windows: { start: Date; end: Date }[], ignoreId?: string) {
  const conflicts: { start: string; end: string }[] = [];
  for (const w of windows) {
    const { rows } = await db.query<{ start_time: Date; end_time: Date }>(
      `SELECT start_time, end_time FROM bookings
       WHERE room_id = $1 AND during && tstzrange($2, $3, '[)') AND ($4::uuid IS NULL OR id <> $4) LIMIT 1`,
      [roomId, w.start, w.end, ignoreId ?? null],
    );
    if (rows[0]) conflicts.push({ start: w.start.toISOString(), end: w.end.toISOString() });
  }
  return conflicts;
}

async function loadOwned(db: Db, id: string, user: User): Promise<BookingRow> {
  const { rows } = await db.query<BookingRow>(`${BOOKING_SELECT} WHERE b.id = $1`, [id]);
  const row = rows[0];
  if (!row) throw notFound("Booking");
  if (row.owner_id !== user.id && user.role !== "admin") throw forbidden("You can only change your own bookings.");
  return row;
}

export function bookingsRouter(db: Db) {
  const router = Router();

  /** All bookings in a window (the calendar). Others' bookings come back as "busy" only. */
  router.get("/", async (req, res) => {
    const q = rangeQuerySchema.parse(req.query);
    const { rows } = await db.query<BookingRow>(
      `${BOOKING_SELECT} WHERE b.during && tstzrange($1, $2, '[)') AND ($3::uuid IS NULL OR b.room_id = $3) ORDER BY b.start_time, r.name`,
      [q.from, q.to, q.roomId ?? null],
    );
    const user = currentUser(req);
    res.json(rows.map((r) => toBooking(r, user)));
  });

  router.get("/mine", async (req, res) => {
    const { scope } = myBookingsQuerySchema.parse(req.query);
    const user = currentUser(req);
    const sql =
      scope === "upcoming"
        ? `${BOOKING_SELECT} WHERE b.owner_id = $1 AND b.end_time > now() ORDER BY b.start_time LIMIT 200`
        : `${BOOKING_SELECT} WHERE b.owner_id = $1 AND b.end_time <= now() ORDER BY b.start_time DESC LIMIT 200`;
    const { rows } = await db.query<BookingRow>(sql, [user.id]);
    res.json(rows.map((r) => toBooking(r, user)));
  });

  router.post("/", async (req, res) => {
    const input = bookingCreateSchema.parse(req.body);
    const user = currentUser(req);
    checkNotPast(input.start);
    const windows = Array.from({ length: input.repeatWeeks + 1 }, (_, i) => ({ start: addWeeks(input.start, i), end: addWeeks(input.end, i) }));
    const seriesId = input.repeatWeeks > 0 ? randomUUID() : null;

    const ids = await withTransaction(db, async (tx) => {
      await checkRoom(tx, input.roomId, input.attendees);
      // Friendly pre-check that names every clashing date. The exclusion constraint still guards races between requests.
      const conflicts = await findConflicts(tx, input.roomId, windows);
      if (conflicts.length) throw bookingConflict({ conflicts });
      const created: string[] = [];
      for (const w of windows) {
        const { rows } = await tx.query<{ id: string }>(
          `INSERT INTO bookings (room_id, owner_id, series_id, title, description, attendees, start_time, end_time)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
          [input.roomId, user.id, seriesId, input.title, input.description ?? null, input.attendees, w.start, w.end],
        );
        created.push(rows[0]!.id);
      }
      return created;
    });

    const { rows } = await db.query<BookingRow>(`${BOOKING_SELECT} WHERE b.id = ANY($1::uuid[]) ORDER BY b.start_time`, [ids]);
    res.status(201).json(rows.map((r) => toBooking(r, user)));
  });

  router.patch("/:id", async (req, res) => {
    const { id } = idParam.parse(req.params);
    const input = bookingUpdateSchema.parse(req.body);
    const user = currentUser(req);
    const existing = await loadOwned(db, id, user);
    if (existing.end_time <= new Date()) throw badRequest("Past bookings can't be changed.");

    const next = {
      roomId: input.roomId ?? existing.room_id,
      attendees: input.attendees ?? existing.attendees,
      start: input.start ?? existing.start_time,
      end: input.end ?? existing.end_time,
    };
    if (input.start) checkNotPast(input.start);

    await withTransaction(db, async (tx) => {
      await checkRoom(tx, next.roomId, next.attendees);
      const conflicts = await findConflicts(tx, next.roomId, [next], id);
      if (conflicts.length) throw bookingConflict({ conflicts });
      await tx.query(
        `UPDATE bookings SET room_id = $2, title = COALESCE($3, title),
           description = CASE WHEN $4::boolean THEN $5 ELSE description END,
           attendees = $6, start_time = $7, end_time = $8
         WHERE id = $1`,
        [id, next.roomId, input.title ?? null, input.description !== undefined, input.description ?? null, next.attendees, next.start, next.end],
      );
    });

    const { rows } = await db.query<BookingRow>(`${BOOKING_SELECT} WHERE b.id = $1`, [id]);
    res.json(toBooking(rows[0]!, user));
  });

  /** ?series=true cancels this and all later occurrences of a weekly series. */
  router.delete("/:id", async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { series } = deleteQuery.parse(req.query);
    const user = currentUser(req);
    const existing = await loadOwned(db, id, user);
    if (existing.end_time <= new Date()) throw badRequest("Past bookings can't be cancelled.");
    if (series === "true" && existing.series_id) {
      await db.query("DELETE FROM bookings WHERE series_id = $1 AND start_time >= $2", [existing.series_id, existing.start_time]);
    } else {
      await db.query("DELETE FROM bookings WHERE id = $1", [id]);
    }
    res.status(204).end();
  });

  return router;
}
