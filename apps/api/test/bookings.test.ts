import { describe, expect, it } from "vitest";
import { addMinutes, floorToSlot, type Booking } from "@meetspace/shared";
import { setupTestApp, slot } from "./helpers";

const { db, signUp, signUpAdmin, createRoom } = setupTestApp();

async function setup() {
  const admin = await signUpAdmin();
  const room = await createRoom(admin.agent, { name: "Orion", capacity: 6 });
  const priya = await signUp({ name: "Priya" });
  const arjun = await signUp({ name: "Arjun", timeZone: "Europe/London" });
  return { admin, room, priya, arjun };
}

describe("creating bookings", () => {
  it("books a free slot", async () => {
    const { room, priya } = await setup();
    const w = slot(3);
    const res = await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Sync", attendees: 4, ...w }).expect(201);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ roomId: room.id, roomName: "Orion", title: "Sync", isMine: true, start: new Date(w.start).toISOString() });
  });

  it("accepts times sent with a +05:30 offset and stores the same instant in UTC", async () => {
    const { room, priya } = await setup();
    const startUtc = addMinutes(floorToSlot(new Date()), 48 * 60);
    const ist = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().replace(".000Z", "+05:30");
    const res = await priya.agent
      .post("/api/bookings")
      .send({ roomId: room.id, title: "IST", attendees: 2, start: ist(startUtc), end: ist(addMinutes(startUtc, 30)) })
      .expect(201);
    expect(res.body[0].start).toBe(startUtc.toISOString());
  });

  it.each([
    ["end before start", (w: { start: string; end: string }) => ({ start: w.end, end: w.start }), /after start/],
    ["off the 30-minute grid", (w: { start: string; end: string }) => ({ ...w, start: addMinutes(new Date(w.start), 10).toISOString() }), /30-minute/],
    ["longer than 8 hours", (w: { start: string; end: string }) => ({ ...w, end: addMinutes(new Date(w.start), 510).toISOString() }), /8 hours/],
  ])("rejects a window that is %s", async (_name, change, message) => {
    const { room, priya } = await setup();
    const res = await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "X", attendees: 2, ...change(slot(3)) }).expect(400);
    expect(res.body.error.message).toMatch(message);
  });

  it("rejects past times, too many people and blocked rooms", async () => {
    const { admin, room, priya } = await setup();
    const past = await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "X", attendees: 2, ...slot(-2) }).expect(400);
    expect(past.body.error.message).toMatch(/past/);
    const crowd = await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "X", attendees: 7, ...slot(3) }).expect(400);
    expect(crowd.body.error.message).toBe("Orion fits 6 people.");
    await admin.agent.patch(`/api/rooms/${room.id}`).send({ blocked: true }).expect(200);
    const blocked = await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "X", attendees: 2, ...slot(3) }).expect(409);
    expect(blocked.body.error.code).toBe("ROOM_BLOCKED");
  });
});

describe("double bookings", () => {
  it("rejects an overlapping booking but allows back-to-back ones", async () => {
    const { room, priya, arjun } = await setup();
    await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "A", attendees: 2, ...slot(4, 60) }).expect(201);
    const clash = await arjun.agent.post("/api/bookings").send({ roomId: room.id, title: "B", attendees: 2, ...slot(4.5, 60) }).expect(409);
    expect(clash.body.error.code).toBe("BOOKING_CONFLICT");
    await arjun.agent.post("/api/bookings").send({ roomId: room.id, title: "C", attendees: 2, ...slot(5, 60) }).expect(201);
    await arjun.agent.post("/api/bookings").send({ roomId: room.id, title: "D", attendees: 2, ...slot(3, 60) }).expect(201);
  });

  it("lets exactly one of several simultaneous requests win the same slot", async () => {
    const { room, priya, arjun, admin } = await setup();
    const w = slot(6);
    const results = await Promise.all(
      [priya, arjun, admin, priya, arjun].map((u, i) => u.agent.post("/api/bookings").send({ roomId: room.id, title: `Race ${i}`, attendees: 2, ...w })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    const { rows } = await db.query("SELECT count(*)::int AS n FROM bookings");
    expect(rows[0].n).toBe(1);
  });

  it("enforces no-overlap in the database itself, not only in the API", async () => {
    const { room, priya } = await setup();
    const w = slot(8);
    await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "A", attendees: 2, ...w }).expect(201);
    await expect(
      db.query("INSERT INTO bookings (room_id, owner_id, title, attendees, start_time, end_time) VALUES ($1, $2, 'Sneaky', 1, $3, $4)", [
        room.id, priya.user.id, w.start, w.end,
      ]),
    ).rejects.toMatchObject({ code: "23P01" });
  });
});

describe("weekly repeats", () => {
  it("creates every occurrence in one series", async () => {
    const { room, priya } = await setup();
    const res = await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Standup", attendees: 3, repeatWeeks: 3, ...slot(2, 30) }).expect(201);
    expect(res.body).toHaveLength(4);
    expect(new Set(res.body.map((b: Booking) => b.seriesId)).size).toBe(1);
    const gap = new Date(res.body[1].start).getTime() - new Date(res.body[0].start).getTime();
    expect(gap).toBe(7 * 86_400_000);
  });

  it("books nothing if any week clashes, and names the clashing date", async () => {
    const { room, priya, arjun } = await setup();
    await arjun.agent.post("/api/bookings").send({ roomId: room.id, title: "Blocker", attendees: 2, ...slot(2 + 14 * 24, 30) }).expect(201);
    const res = await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Standup", attendees: 3, repeatWeeks: 3, ...slot(2, 30) }).expect(409);
    expect(res.body.error.details.conflicts).toEqual([slot(2 + 14 * 24, 30)]);
    expect((await db.query("SELECT count(*)::int AS n FROM bookings")).rows[0].n).toBe(1);
  });

  it("cancels this and later occurrences with ?series=true", async () => {
    const { room, priya } = await setup();
    const created = (await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Standup", attendees: 3, repeatWeeks: 3, ...slot(2, 30) }).expect(201)).body;
    await priya.agent.delete(`/api/bookings/${created[1].id}?series=true`).expect(204);
    const left = (await priya.agent.get("/api/bookings/mine").expect(200)).body;
    expect(left.map((b: Booking) => b.id)).toEqual([created[0].id]);
  });
});

describe("privacy and permissions", () => {
  it("shows others' bookings as busy only, but admins see the details", async () => {
    const { admin, room, priya, arjun } = await setup();
    const w = slot(3);
    await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Salary talk", description: "private", attendees: 2, ...w }).expect(201);
    const range = `from=${slot(0).start}&to=${slot(48).start}`;

    const asArjun = (await arjun.agent.get(`/api/bookings?${range}`).expect(200)).body[0];
    expect(asArjun).toMatchObject({ isMine: false, title: null, description: null, ownerName: null, attendees: null, start: new Date(w.start).toISOString() });
    expect(JSON.stringify(asArjun)).not.toContain("Salary");

    const asAdmin = (await admin.agent.get(`/api/bookings?${range}`).expect(200)).body[0];
    expect(asAdmin).toMatchObject({ title: "Salary talk", ownerName: "Priya", isMine: false });
  });

  it("only the owner or an admin can change or cancel a booking", async () => {
    const { admin, room, priya, arjun } = await setup();
    const b = (await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Mine", attendees: 2, ...slot(3) }).expect(201)).body[0];
    await arjun.agent.patch(`/api/bookings/${b.id}`).send({ title: "Stolen" }).expect(403);
    await arjun.agent.delete(`/api/bookings/${b.id}`).expect(403);
    await admin.agent.delete(`/api/bookings/${b.id}`).expect(204);
  });

  it("requires a range of at most 62 days for the calendar feed", async () => {
    const { priya } = await setup();
    await priya.agent.get(`/api/bookings?from=${slot(0).start}&to=${slot(63 * 24).start}`).expect(400);
    await priya.agent.get("/api/bookings").expect(400);
  });
});

describe("rescheduling", () => {
  it("moves a booking, ignoring its own old slot when checking clashes", async () => {
    const { room, priya } = await setup();
    const b = (await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Move me", attendees: 2, ...slot(3, 60) }).expect(201)).body[0];
    const res = await priya.agent.patch(`/api/bookings/${b.id}`).send(slot(3.5, 60)).expect(200);
    expect(res.body.start).toBe(new Date(slot(3.5).start).toISOString());
  });

  it("refuses to move onto someone else's booking", async () => {
    const { room, priya, arjun } = await setup();
    await arjun.agent.post("/api/bookings").send({ roomId: room.id, title: "Theirs", attendees: 2, ...slot(10) }).expect(201);
    const b = (await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Mine", attendees: 2, ...slot(3) }).expect(201)).body[0];
    expect((await priya.agent.patch(`/api/bookings/${b.id}`).send(slot(10)).expect(409)).body.error.code).toBe("BOOKING_CONFLICT");
  });

  it("requires start and end together, and checks capacity of the new room", async () => {
    const { admin, room, priya } = await setup();
    const small = (await admin.agent.post("/api/rooms").send({ name: "Nook", floor: 1, capacity: 2, equipment: [] }).expect(201)).body;
    const b = (await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Team", attendees: 5, ...slot(3) }).expect(201)).body[0];
    await priya.agent.patch(`/api/bookings/${b.id}`).send({ start: slot(4).start }).expect(400);
    expect((await priya.agent.patch(`/api/bookings/${b.id}`).send({ roomId: small.id }).expect(400)).body.error.message).toBe("Nook fits 2 people.");
  });

  it("lists my upcoming bookings in time order", async () => {
    const { room, priya, arjun } = await setup();
    await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Later", attendees: 2, ...slot(9) }).expect(201);
    await priya.agent.post("/api/bookings").send({ roomId: room.id, title: "Sooner", attendees: 2, ...slot(4) }).expect(201);
    await arjun.agent.post("/api/bookings").send({ roomId: room.id, title: "Not mine", attendees: 2, ...slot(6) }).expect(201);
    const mine = (await priya.agent.get("/api/bookings/mine?scope=upcoming").expect(200)).body;
    expect(mine.map((b: Booking) => b.title)).toEqual(["Sooner", "Later"]);
  });
});
