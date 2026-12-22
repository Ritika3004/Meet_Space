import type { Booking, Equipment, Role, Room, User } from "@meetspace/shared";

export interface UserRow { id: string; name: string; email: string; role: Role; time_zone: string }
export const toUser = (r: UserRow): User => ({ id: r.id, name: r.name, email: r.email, role: r.role, timeZone: r.time_zone });

export interface RoomRow { id: string; name: string; floor: number; capacity: number; equipment: Equipment[]; blocked: boolean; available?: boolean | null }
export const toRoom = (r: RoomRow): Room => ({
  id: r.id, name: r.name, floor: r.floor, capacity: r.capacity, equipment: r.equipment, blocked: r.blocked, available: r.available ?? null,
});

export interface BookingRow {
  id: string; room_id: string; room_name: string; owner_id: string; owner_name: string; series_id: string | null;
  title: string; description: string | null; attendees: number; start_time: Date; end_time: Date;
}

/** Privacy rule: people who neither own the booking nor are admins only learn that the slot is busy. */
export function toBooking(r: BookingRow, viewer: { id: string; role: Role }): Booking {
  const isMine = r.owner_id === viewer.id;
  const canSee = isMine || viewer.role === "admin";
  return {
    id: r.id, roomId: r.room_id, roomName: r.room_name, start: r.start_time.toISOString(), end: r.end_time.toISOString(),
    isMine, seriesId: canSee ? r.series_id : null,
    title: canSee ? r.title : null, description: canSee ? r.description : null,
    attendees: canSee ? r.attendees : null, ownerName: canSee ? r.owner_name : null,
  };
}

export const BOOKING_SELECT = `
  SELECT b.id, b.room_id, r.name AS room_name, b.owner_id, u.name AS owner_name, b.series_id,
         b.title, b.description, b.attendees, b.start_time, b.end_time
  FROM bookings b JOIN rooms r ON r.id = b.room_id JOIN users u ON u.id = b.owner_id`;
