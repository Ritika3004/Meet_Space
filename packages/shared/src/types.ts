import type { Equipment, Role } from "./schemas";

/** Shapes returned by the API (dates as ISO strings). */
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  timeZone: string;
}

export interface Room {
  id: string;
  name: string;
  floor: number;
  capacity: number;
  equipment: Equipment[];
  blocked: boolean;
  /** Only set when the request gave a time window: whether the room is free for all of it. */
  available: boolean | null;
}

/** A booking as others see it: private fields are null unless you own it or are an admin. */
export interface Booking {
  id: string;
  roomId: string;
  roomName: string;
  start: string;
  end: string;
  isMine: boolean;
  seriesId: string | null;
  title: string | null;
  description: string | null;
  attendees: number | null;
  ownerName: string | null;
}

export interface UsageStats {
  from: string;
  to: string;
  timeZone: string;
  workingHoursPerRoom: number;
  rooms: { roomId: string; roomName: string; bookedHours: number; utilization: number }[];
  byWeekday: { weekday: number; label: string; bookedHours: number }[];
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}
