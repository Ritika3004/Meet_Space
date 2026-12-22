import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Booking, BookingCreateInput, BookingUpdateInput } from "@meetspace/shared";
import { api } from "../../lib/api";

export type Scope = "upcoming" | "past";
export const mineKey = (scope: Scope) => ["bookings", "mine", scope] as const;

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

/** Optimistic: the booking disappears from My bookings at once and comes back if the server refuses. */
export function useCancelBooking() {
  const qc = useQueryClient();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ booking, series }: { booking: Booking; series: boolean }) =>
      api.delete(`/bookings/${booking.id}${series ? "?series=true" : ""}`),
    onMutate: async ({ booking, series }) => {
      const key = mineKey("upcoming");
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Booking[]>(key);
      qc.setQueryData<Booking[]>(key, (list) =>
        list?.filter((b) => (series && booking.seriesId ? !(b.seriesId === booking.seriesId && b.start >= booking.start) : b.id !== booking.id)),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(mineKey("upcoming"), ctx.previous);
    },
    onSettled: invalidate,
  });
}
