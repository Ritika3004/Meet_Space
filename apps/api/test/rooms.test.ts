import { describe, expect, it } from "vitest";
import request from "supertest";
import { setupTestApp, slot } from "./helpers";

const { app, signUp, signUpAdmin, createRoom } = setupTestApp();

describe("rooms", () => {
  it("requires sign-in", async () => {
    await request(app).get("/api/rooms").expect(401);
  });

  it("filters by capacity, equipment and floor", async () => {
    const { agent: admin } = await signUpAdmin();
    await createRoom(admin, { name: "Small", capacity: 4, equipment: ["whiteboard"], floor: 1 });
    await createRoom(admin, { name: "Video", capacity: 8, equipment: ["video", "whiteboard"], floor: 2 });
    await createRoom(admin, { name: "Big", capacity: 20, equipment: ["video", "projector"], floor: 2 });
    const { agent } = await signUp();

    const names = async (q: string) => (await agent.get(`/api/rooms?${q}`).expect(200)).body.map((r: { name: string }) => r.name);
    // Sorted by floor, then name.
    expect(await names("capacity=6")).toEqual(["Big", "Video"]);
    expect(await names("equipment=video,whiteboard")).toEqual(["Video"]);
    expect(await names("floor=2&equipment=projector")).toEqual(["Big"]);
  });

  it("reports availability for a time window, treating blocked rooms as unavailable", async () => {
    const { agent: admin } = await signUpAdmin();
    const busy = await createRoom(admin, { name: "Busy" });
    await createRoom(admin, { name: "Free" });
    await createRoom(admin, { name: "Closed", blocked: true });
    const w = slot(24);
    await admin.post("/api/bookings").send({ roomId: busy.id, title: "Taken", attendees: 2, ...w }).expect(201);

    const res = await admin.get(`/api/rooms?from=${w.start}&to=${w.end}`).expect(200);
    const avail = Object.fromEntries(res.body.map((r: { name: string; available: boolean }) => [r.name, r.available]));
    expect(avail).toEqual({ Busy: false, Free: true, Closed: false });
  });

  it("only lets admins create, edit and delete rooms", async () => {
    const { agent } = await signUp();
    await agent.post("/api/rooms").send({ name: "Mine", floor: 1, capacity: 4, equipment: [] }).expect(403);
    const { agent: admin } = await signUpAdmin();
    const room = await createRoom(admin);
    await agent.patch(`/api/rooms/${room.id}`).send({ blocked: true }).expect(403);
    const res = await admin.patch(`/api/rooms/${room.id}`).send({ blocked: true, capacity: 10 }).expect(200);
    expect(res.body).toMatchObject({ blocked: true, capacity: 10, name: room.name });
  });

  it("rejects duplicate room names case-insensitively", async () => {
    const { agent: admin } = await signUpAdmin();
    await createRoom(admin, { name: "Orion" });
    const res = await admin.post("/api/rooms").send({ name: "orion", floor: 1, capacity: 4, equipment: [] }).expect(409);
    expect(res.body.error.code).toBe("ROOM_NAME_TAKEN");
  });

  it("won't delete a room with upcoming bookings", async () => {
    const { agent: admin } = await signUpAdmin();
    const room = await createRoom(admin);
    const booking = (await admin.post("/api/bookings").send({ roomId: room.id, title: "Keep", attendees: 2, ...slot(5) }).expect(201)).body[0];
    expect((await admin.delete(`/api/rooms/${room.id}`).expect(409)).body.error.code).toBe("ROOM_HAS_BOOKINGS");
    await admin.delete(`/api/bookings/${booking.id}`).expect(204);
    await admin.delete(`/api/rooms/${room.id}`).expect(204);
  });

  it("returns 400 for a malformed id and 404 for a missing room", async () => {
    const { agent } = await signUp();
    await agent.get("/api/rooms/not-a-uuid").expect(400);
    await agent.get("/api/rooms/4b0c8a5e-6f1d-4c1a-9a43-2b7f3d9e1a10").expect(404);
  });
});
