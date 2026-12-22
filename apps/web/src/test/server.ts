import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { overlaps, type Booking, type Equipment, type Room, type User } from "@meetspace/shared";

/** A tiny in-memory fake of the auth API, so component tests run without the real server. */
interface Account extends User { password: string }
const seed = (): Account[] => [
  { id: "u-admin", name: "Meera Admin", email: "admin@meetspace.dev", password: "Admin@12345", role: "admin", timeZone: "Asia/Kolkata" },
  { id: "u-priya", name: "Priya Sharma", email: "priya@meetspace.dev", password: "Priya@12345", role: "employee", timeZone: "Asia/Kolkata" },
];
let accounts = seed();
let sessionUserId: string | null = null;

type RoomRow = Omit<Room, "available">;
interface BookingRow { id: string; roomId: string; ownerId: string; seriesId: string | null; title: string; description: string | null; attendees: number; start: string; end: string }
const seedRooms = (): RoomRow[] => [
  { id: "r-orion", name: "Orion", floor: 1, capacity: 4, equipment: ["whiteboard"], blocked: false },
  { id: "r-andromeda", name: "Andromeda", floor: 1, capacity: 8, equipment: ["video", "whiteboard"], blocked: false },
  { id: "r-vega", name: "Vega", floor: 2, capacity: 12, equipment: ["projector", "video"], blocked: false },
  { id: "r-pegasus", name: "Pegasus", floor: 4, capacity: 6, equipment: ["projector"], blocked: true },
];
let rooms = seedRooms();
let bookings: BookingRow[] = [];
let nextId = 1;

export function resetDb() {
  accounts = seed();
  sessionUserId = null;
  rooms = seedRooms();
  bookings = [];
  nextId = 1;
}

/** Test helper: put a booking straight into the fake database. */
export function addBooking(b: Omit<BookingRow, "id" | "seriesId" | "description"> & Partial<Pick<BookingRow, "seriesId" | "description">>) {
  const row: BookingRow = { id: `b-${nextId++}`, seriesId: null, description: null, ...b };
  bookings.push(row);
  return row;
}

const clash = (roomId: string, start: string, end: string, ignore?: string) =>
  bookings.some((b) => b.roomId === roomId && b.id !== ignore && overlaps(new Date(b.start), new Date(b.end), new Date(start), new Date(end)));

function toBooking(b: BookingRow): Booking {
  const viewer = accounts.find((a) => a.id === sessionUserId);
  const owner = accounts.find((a) => a.id === b.ownerId);
  const mine = b.ownerId === sessionUserId;
  const see = mine || viewer?.role === "admin";
  return {
    id: b.id, roomId: b.roomId, roomName: rooms.find((r) => r.id === b.roomId)!.name, start: b.start, end: b.end, isMine: mine,
    seriesId: see ? b.seriesId : null, title: see ? b.title : null, description: see ? b.description : null,
    attendees: see ? b.attendees : null, ownerName: see ? owner?.name ?? null : null,
  };
}
export function signInAs(email: string) {
  sessionUserId = accounts.find((a) => a.email === email)?.id ?? null;
}

const publicUser = ({ password: _pw, ...u }: Account): User => u;
const err = (status: number, code: string, message: string, details?: unknown) => HttpResponse.json({ error: { code, message, details } }, { status });

export const handlers = [
  http.get("*/api/auth/me", () => {
    const me = accounts.find((a) => a.id === sessionUserId);
    return me ? HttpResponse.json(publicUser(me)) : err(401, "UNAUTHENTICATED", "Please sign in.");
  }),
  http.post("*/api/auth/login", async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string };
    const acct = accounts.find((a) => a.email === body.email && a.password === body.password);
    if (!acct) return err(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    sessionUserId = acct.id;
    return HttpResponse.json(publicUser(acct));
  }),
  http.post("*/api/auth/register", async ({ request }) => {
    const body = (await request.json()) as Omit<Account, "id" | "role">;
    if (accounts.some((a) => a.email === body.email)) return err(409, "EMAIL_TAKEN", "An account with this email already exists.");
    const acct: Account = { ...body, id: `u-${accounts.length + 1}`, role: "employee" };
    accounts.push(acct);
    sessionUserId = acct.id;
    return HttpResponse.json(publicUser(acct), { status: 201 });
  }),
  http.post("*/api/auth/logout", () => {
    sessionUserId = null;
    return new HttpResponse(null, { status: 204 });
  }),
  http.patch("*/api/auth/me", async ({ request }) => {
    const me = accounts.find((a) => a.id === sessionUserId);
    if (!me) return err(401, "UNAUTHENTICATED", "Please sign in.");
    Object.assign(me, (await request.json()) as Partial<User>);
    return HttpResponse.json(publicUser(me));
  }),
];

const roomHandlers = [
  http.get("*/api/rooms", ({ request }) => {
    const q = new URL(request.url).searchParams;
    const from = q.get("from");
    const to = q.get("to");
    const capacity = Number(q.get("capacity") ?? 0);
    const equipment = (q.get("equipment")?.split(",") ?? []) as Equipment[];
    const floor = q.get("floor");
    const list = rooms
      .filter((r) => r.capacity >= capacity && equipment.every((e) => r.equipment.includes(e)) && (floor === null || r.floor === Number(floor)))
      .sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name))
      .map((r): Room => ({ ...r, available: from && to ? !r.blocked && !clash(r.id, from, to) : null }));
    return HttpResponse.json(list);
  }),
  http.get("*/api/bookings", ({ request }) => {
    const q = new URL(request.url).searchParams;
    const from = new Date(q.get("from")!);
    const to = new Date(q.get("to")!);
    const list = bookings.filter((b) => overlaps(new Date(b.start), new Date(b.end), from, to)).sort((a, b) => a.start.localeCompare(b.start));
    return HttpResponse.json(list.map(toBooking));
  }),
  http.get("*/api/bookings/mine", ({ request }) => {
    const past = new URL(request.url).searchParams.get("scope") === "past";
    const now = Date.now();
    const list = bookings
      .filter((b) => b.ownerId === sessionUserId && (past ? new Date(b.end).getTime() <= now : new Date(b.end).getTime() > now))
      .sort((a, b) => (past ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)));
    return HttpResponse.json(list.map(toBooking));
  }),
  http.post("*/api/bookings", async ({ request }) => {
    const body = (await request.json()) as { roomId: string; title: string; description?: string; attendees: number; start: string; end: string; repeatWeeks?: number };
    const room = rooms.find((r) => r.id === body.roomId)!;
    if (body.attendees > room.capacity) return err(400, "BAD_REQUEST", `${room.name} fits ${room.capacity} people.`, [{ path: "attendees", message: `${room.name} fits ${room.capacity} people.` }]);
    const week = 7 * 86_400_000;
    const windows = Array.from({ length: (body.repeatWeeks ?? 0) + 1 }, (_, i) => ({
      start: new Date(new Date(body.start).getTime() + i * week).toISOString(),
      end: new Date(new Date(body.end).getTime() + i * week).toISOString(),
    }));
    const conflicts = windows.filter((w) => clash(room.id, w.start, w.end));
    if (conflicts.length) return err(409, "BOOKING_CONFLICT", "This room is already booked for part of that time.", { conflicts });
    const seriesId = windows.length > 1 ? `s-${nextId}` : null;
    const created = windows.map((w) =>
      addBooking({ roomId: room.id, ownerId: sessionUserId!, title: body.title, description: body.description ?? null, attendees: body.attendees, seriesId, ...w }),
    );
    return HttpResponse.json(created.map(toBooking), { status: 201 });
  }),
  http.patch("*/api/bookings/:id", async ({ params, request }) => {
    const b = bookings.find((x) => x.id === params.id)!;
    const body = (await request.json()) as { start: string; end: string; roomId?: string };
    if (clash(body.roomId ?? b.roomId, body.start, body.end, b.id)) return err(409, "BOOKING_CONFLICT", "This room is already booked for part of that time.", { conflicts: [body] });
    Object.assign(b, body);
    return HttpResponse.json(toBooking(b));
  }),
  http.delete("*/api/bookings/:id", ({ params, request }) => {
    const b = bookings.find((x) => x.id === params.id);
    if (!b) return err(404, "NOT_FOUND", "Booking not found.");
    const series = new URL(request.url).searchParams.get("series") === "true";
    bookings = bookings.filter((x) => (series && b.seriesId ? !(x.seriesId === b.seriesId && x.start >= b.start) : x.id !== b.id));
    return new HttpResponse(null, { status: 204 });
  }),
];
const adminHandlers = [
  http.post("*/api/rooms", async ({ request }) => {
    const body = (await request.json()) as RoomRow;
    if (rooms.some((r) => r.name.toLowerCase() === body.name.toLowerCase())) return err(409, "ROOM_NAME_TAKEN", "A room with this name already exists.");
    const room = { ...body, id: `r-${nextId++}` };
    rooms.push(room);
    return HttpResponse.json({ ...room, available: null }, { status: 201 });
  }),
  http.patch("*/api/rooms/:id", async ({ params, request }) => {
    const room = rooms.find((r) => r.id === params.id)!;
    Object.assign(room, await request.json());
    return HttpResponse.json({ ...room, available: null });
  }),
  http.delete("*/api/rooms/:id", ({ params }) => {
    const n = bookings.filter((b) => b.roomId === params.id && new Date(b.end).getTime() > Date.now()).length;
    if (n) return err(409, "ROOM_HAS_BOOKINGS", `This room has ${n} upcoming booking${n === 1 ? "" : "s"}. Block it instead, or cancel them first.`);
    rooms = rooms.filter((r) => r.id !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),
  http.get("*/api/stats/usage", ({ request }) => {
    const q = new URL(request.url).searchParams;
    const hoursFor = (id: string) => bookings.filter((b) => b.roomId === id).reduce((s, b) => s + (new Date(b.end).getTime() - new Date(b.start).getTime()) / 3_600_000, 0);
    return HttpResponse.json({
      from: q.get("from"), to: q.get("to"), timeZone: "Asia/Kolkata", workingHoursPerRoom: 45,
      rooms: rooms.map((r) => ({ roomId: r.id, roomName: r.name, bookedHours: hoursFor(r.id), utilization: Math.round((hoursFor(r.id) / 45) * 1000) / 1000 })),
      byWeekday: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => ({ weekday: i + 1, label, bookedHours: i === 2 ? 3 : 0 })),
    });
  }),
];
handlers.push(...roomHandlers, ...adminHandlers);

export const server = setupServer(...handlers);
export { http, HttpResponse };
