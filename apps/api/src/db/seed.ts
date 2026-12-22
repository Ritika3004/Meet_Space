/** Resets the database to demo data: 8 rooms, 3 users and bookings spread over this week and next. */
import bcrypt from "bcryptjs";
import { addMinutes } from "@meetspace/shared";
import { loadConfig } from "../config";
import { createPool, withTransaction } from "./pool";
import { migrate } from "./migrate";

const config = loadConfig();
if (config.isProd) throw new Error("Refusing to seed a production database.");

export const DEMO_USERS = [
  { name: "Meera Admin", email: "admin@meetspace.dev", password: "Admin@12345", role: "admin", timeZone: "Asia/Kolkata" },
  { name: "Priya Sharma", email: "priya@meetspace.dev", password: "Priya@12345", role: "employee", timeZone: "Asia/Kolkata" },
  { name: "Arjun Mehta", email: "arjun@meetspace.dev", password: "Arjun@12345", role: "employee", timeZone: "Europe/London" },
] as const;

const ROOMS = [
  { name: "Orion", floor: 1, capacity: 4, equipment: ["whiteboard"], blocked: false },
  { name: "Andromeda", floor: 1, capacity: 8, equipment: ["video", "whiteboard"], blocked: false },
  { name: "Lyra", floor: 2, capacity: 6, equipment: ["video"], blocked: false },
  { name: "Vega", floor: 2, capacity: 12, equipment: ["projector", "video", "whiteboard"], blocked: false },
  { name: "Nova", floor: 3, capacity: 2, equipment: [], blocked: false },
  { name: "Atlas", floor: 3, capacity: 20, equipment: ["projector", "video"], blocked: false },
  { name: "Polaris", floor: 4, capacity: 10, equipment: ["video", "whiteboard"], blocked: false },
  { name: "Pegasus", floor: 4, capacity: 6, equipment: ["projector"], blocked: true },
];

// [roomIndex, dayOffset from Monday, startHour (IST), durationMinutes, ownerIndex, title, attendees]
const PATTERN: [number, number, number, number, number, string, number][] = [
  [1, 0, 10, 60, 1, "Sprint planning", 6], [3, 0, 14, 90, 0, "Quarterly review", 10], [2, 1, 11, 30, 2, "1:1 with Priya", 2],
  [0, 1, 15, 60, 1, "Design critique", 4], [5, 2, 10, 120, 0, "All-hands", 18], [1, 2, 16, 60, 2, "Client demo", 5],
  [6, 3, 9, 60, 1, "Hiring sync", 6], [3, 3, 13, 60, 2, "Architecture review", 8], [4, 4, 12, 30, 1, "Phone call", 1],
  [2, 4, 15, 90, 0, "Retro", 6],
];

const db = createPool(config.DATABASE_URL);
try {
  await migrate(db);
  const ist = (date: Date, hour: number) => addMinutes(date, hour * 60 - 330); // IST is UTC+05:30
  const now = new Date();
  const mondayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));

  await withTransaction(db, async (tx) => {
    await tx.query("TRUNCATE bookings, rooms, users");
    const userIds: string[] = [];
    for (const u of DEMO_USERS) {
      const { rows } = await tx.query<{ id: string }>(
        "INSERT INTO users (name, email, password_hash, role, time_zone) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        [u.name, u.email, await bcrypt.hash(u.password, 12), u.role, u.timeZone],
      );
      userIds.push(rows[0]!.id);
    }
    const roomIds: string[] = [];
    for (const r of ROOMS) {
      const { rows } = await tx.query<{ id: string }>(
        "INSERT INTO rooms (name, floor, capacity, equipment, blocked) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        [r.name, r.floor, r.capacity, r.equipment, r.blocked],
      );
      roomIds.push(rows[0]!.id);
    }
    for (const week of [0, 1]) {
      for (const [room, day, hour, mins, owner, title, attendees] of PATTERN) {
        const start = ist(addMinutes(mondayUtc, (week * 7 + day) * 1440), hour);
        await tx.query(
          "INSERT INTO bookings (room_id, owner_id, title, attendees, start_time, end_time) VALUES ($1, $2, $3, $4, $5, $6)",
          [roomIds[room], userIds[owner], title, attendees, start, addMinutes(start, mins)],
        );
      }
    }
  });
  console.log(`Seeded ${ROOMS.length} rooms, ${DEMO_USERS.length} users, ${PATTERN.length * 2} bookings.`);
  for (const u of DEMO_USERS) console.log(`  ${u.role.padEnd(8)} ${u.email} / ${u.password}`);
} finally {
  await db.end();
}
