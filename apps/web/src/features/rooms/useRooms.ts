import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { Equipment, Room } from "@meetspace/shared";
import { api } from "../../lib/api";

export interface RoomQuery { from?: string; to?: string; capacity?: number; equipment?: Equipment[]; floor?: number }

export function roomsQueryString(q: RoomQuery): string {
  const p = new URLSearchParams();
  if (q.from && q.to) { p.set("from", q.from); p.set("to", q.to); }
  if (q.capacity) p.set("capacity", String(q.capacity));
  if (q.equipment?.length) p.set("equipment", q.equipment.join(","));
  if (q.floor !== undefined) p.set("floor", String(q.floor));
  return p.toString();
}

export function useRooms(q: RoomQuery = {}) {
  const qs = roomsQueryString(q);
  return useQuery({
    queryKey: ["rooms", qs],
    queryFn: ({ signal }) => api.get<Room[]>(`/rooms${qs ? `?${qs}` : ""}`, signal),
    placeholderData: keepPreviousData, // keep showing the old results while new filters load
  });
}
