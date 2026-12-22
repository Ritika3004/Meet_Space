import request from "supertest";
import bcrypt from "bcryptjs";
import { afterAll, beforeEach } from "vitest";
import { addMinutes, floorToSlot, type Room, type RoomInput, type User } from "@meetspace/shared";
import { loadConfig } from "../src/config";
import { createPool } from "../src/db/pool";
import { createApp } from "../src/app";

/** One app + pool per test file; tables are emptied before every test. */
export function setupTestApp() {
  const config = loadConfig();
  const db = createPool(config.DATABASE_URL);
  const app = createApp(db, config);
  beforeEach(async () => {
    await db.query("TRUNCATE bookings, rooms, users");
  });
  afterAll(async () => {
    await db.end();
  });

  let n = 0;
  const signUp = async (overrides: Partial<{ name: string; email: string; password: string; timeZone: string }> = {}) => {
    const agent = request.agent(app);
    const body = { name: `User ${++n}`, email: `user${n}-${Date.now()}@test.dev`, password: "Passw0rd!", timeZone: "Asia/Kolkata", ...overrides };
    const res = await agent.post("/api/auth/register").send(body).expect(201);
    return { agent, user: res.body as User, password: body.password };
  };

  const signUpAdmin = async () => {
    const email = `admin${++n}@test.dev`;
    // Admins can't self-register, so insert one directly (bcrypt cost 4 keeps tests fast).
    await db.query("INSERT INTO users (name, email, password_hash, role, time_zone) VALUES ($1, $2, $3, 'admin', 'Asia/Kolkata')", [
      "Admin", email, await bcrypt.hash("Adm1n-pass", 4),
    ]);
    const agent = request.agent(app);
    const res = await agent.post("/api/auth/login").send({ email, password: "Adm1n-pass" }).expect(200);
    return { agent, user: res.body as User };
  };

  const createRoom = async (admin: request.Agent, room: Partial<RoomInput> = {}) => {
    const res = await admin
      .post("/api/rooms")
      .send({ name: `Room ${++n}`, floor: 1, capacity: 8, equipment: ["video"], ...room })
      .expect(201);
    return res.body as Room;
  };

  return { app, db, signUp, signUpAdmin, createRoom };
}

/** A slot-aligned window starting `hoursAhead` hours from now (well in the future, so "not in the past" checks pass). */
export function slot(hoursAhead: number, minutes = 60) {
  const start = addMinutes(floorToSlot(new Date()), hoursAhead * 60);
  return { start: start.toISOString(), end: addMinutes(start, minutes).toISOString() };
}
