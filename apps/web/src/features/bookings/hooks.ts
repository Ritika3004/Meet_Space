import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Booking, BookingCreateInput, BookingUpdateInput } from "@meetspace/shared";
import { api } from "../../lib/api";

export type Scope = "upcoming" | "past";
export const mineKey = (scope: Scope) => ["bookings", "mine", scope] as const;

export function useRangeBookings(from: string, to: string) {
  return useQuery({
    queryKey: ["bookings", "range", from, to],
    queryFn: ({ signal }) => api.get<Booking[]>(`/bookings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, signal),
  });
}

export function useMyBookings(scope: Scope) {
  return useQuery({ queryKey: mineKey(scope), queryFn: ({ signal }) => api.get<Booking[]>(`/bookings/mine?scope=${scope}`, signal) });
}

/** After any change, availability and every booking list may be stale. */
function useInvalidateAll() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: ["rooms"] }), qc.invalidateQueries({ queryKey: ["bookings"] })]);
}

export function useCreateBooking() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (input: BookingCreateInput) => api.post<Booking[]>("/bookings", input),
    onSettled: invalidate,
  });
}

export function useUpdateBooking() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, ...patch }: BookingUpdateInput & { id: string }) => api.patch<Booking>(`/bookings/${id}`, patch),
    onSettled: invalidate,
  });
}

/** Optimistic: the booking disappears from every list and the calendar at once, and comes back if the server refuses. */
export function useCancelBooking() {
  const qc = useQueryClient();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ booking, series }: { booking: Booking; series: boolean }) =>
      api.delete(`/bookings/${booking.id}${series ? "?series=true" : ""}`),
    onMutate: async ({ booking, series }) => {
      await qc.cancelQueries({ queryKey: ["bookings"] });
      const snapshot = qc.getQueriesData<Booking[]>({ queryKey: ["bookings"] });
      const gone = (b: Booking) => (series && booking.seriesId ? b.seriesId === booking.seriesId && b.start >= booking.start : b.id === booking.id);
      qc.setQueriesData<Booking[]>({ queryKey: ["bookings"] }, (list) => list?.filter((b) => !gone(b)));
      return { snapshot };
    },
    onError: (_err, _vars, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: invalidate,
  });
}

export interface MoveInput { booking: Booking; roomId: string; roomName: string; start: string; end: string }

/** Optimistic move/resize from the calendar: the block jumps to its new place at once and snaps back on error. */
export function useMoveBooking() {
  const qc = useQueryClient();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ booking, roomId, start, end }: MoveInput) =>
      api.patch<Booking>(`/bookings/${booking.id}`, { start, end, ...(roomId !== booking.roomId ? { roomId } : {}) }),
    onMutate: async ({ booking, roomId, roomName, start, end }) => {
      await qc.cancelQueries({ queryKey: ["bookings"] });
      const snapshot = qc.getQueriesData<Booking[]>({ queryKey: ["bookings"] });
      qc.setQueriesData<Booking[]>({ queryKey: ["bookings"] }, (list) =>
        list?.map((b) => (b.id === booking.id ? { ...b, roomId, roomName, start, end } : b)),
      );
      return { snapshot };
    },
    onError: (_err, _vars, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: invalidate,
  });
}
