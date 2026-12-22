import { Router } from "express";
import { roomInputSchema, roomQuerySchema, roomUpdateSchema } from "@meetspace/shared";
import { z } from "zod";
import type { Db } from "../db/pool";
import { AppError, notFound } from "../lib/errors";
import { toRoom, type RoomRow } from "../lib/mappers";
import { requireAdmin } from "../middleware/auth";

const idParam = z.object({ id: z.uuid({ error: "Invalid room id." }) });
const ROOM_COLUMNS = "id, name, floor, capacity, equipment, blocked";

const nameTaken = (err: { code?: string }) => {
  if (err.code === "23505") throw new AppError(409, "ROOM_NAME_TAKEN", "A room with this name already exists.");
  throw err;
};

export function roomsRouter(db: Db) {
  const router = Router();

  /** Filters rooms; with from/to, also says whether each room is free (and not blocked) for that whole window. */
  router.get("/", async (req, res) => {
    const q = roomQuerySchema.parse(req.query);
    const { rows } = await db.query<RoomRow>(
      `SELECT ${ROOM_COLUMNS},
         CASE WHEN $1::timestamptz IS NULL THEN NULL
              ELSE NOT blocked AND NOT EXISTS (
                SELECT 1 FROM bookings b WHERE b.room_id = rooms.id AND b.during && tstzrange($1, $2, '[)'))
         END AS available
       FROM rooms
       WHERE ($3::int IS NULL OR capacity >= $3)
         AND ($4::text[] IS NULL OR equipment @> $4)
         AND ($5::int IS NULL OR floor = $5)
       ORDER BY floor, name`,
      [q.from ?? null, q.to ?? null, q.capacity ?? null, q.equipment ?? null, q.floor ?? null],
    );
    res.json(rows.map(toRoom));
  });

  router.get("/:id", async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { rows } = await db.query<RoomRow>(`SELECT ${ROOM_COLUMNS} FROM rooms WHERE id = $1`, [id]);
    if (!rows[0]) throw notFound("Room");
    res.json(toRoom(rows[0]));
  });

  router.post("/", requireAdmin, async (req, res) => {
    const r = roomInputSchema.parse(req.body);
    const { rows } = await db
      .query<RoomRow>(
        `INSERT INTO rooms (name, floor, capacity, equipment, blocked) VALUES ($1, $2, $3, $4, $5) RETURNING ${ROOM_COLUMNS}`,
        [r.name, r.floor, r.capacity, r.equipment, r.blocked],
      )
      .catch(nameTaken);
    res.status(201).json(toRoom(rows[0]!));
  });

  router.patch("/:id", requireAdmin, async (req, res) => {
    const { id } = idParam.parse(req.params);
    const r = roomUpdateSchema.parse(req.body);
    const { rows } = await db
      .query<RoomRow>(
        `UPDATE rooms SET name = COALESCE($2, name), floor = COALESCE($3, floor), capacity = COALESCE($4, capacity),
           equipment = COALESCE($5, equipment), blocked = COALESCE($6, blocked)
         WHERE id = $1 RETURNING ${ROOM_COLUMNS}`,
        [id, r.name ?? null, r.floor ?? null, r.capacity ?? null, r.equipment ?? null, r.blocked ?? null],
      )
      .catch(nameTaken);
    if (!rows[0]) throw notFound("Room");
    res.json(toRoom(rows[0]));
  });

  /** Refuses while future bookings exist, so nobody's meeting silently disappears. Block the room instead. */
  router.delete("/:id", requireAdmin, async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { rows: upcoming } = await db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM bookings WHERE room_id = $1 AND end_time > now()",
      [id],
    );
    const n = upcoming[0]!.n;
    if (n > 0) {
      throw new AppError(409, "ROOM_HAS_BOOKINGS", `This room has ${n} upcoming booking${n === 1 ? "" : "s"}. Block it instead, or cancel them first.`, { upcoming: n });
    }
    const { rowCount } = await db.query("DELETE FROM rooms WHERE id = $1", [id]);
    if (!rowCount) throw notFound("Room");
    res.status(204).end();
  });

  return router;
}
