import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Room, RoomInput, UsageStats } from "@meetspace/shared";
import { api } from "../../lib/api";

function useInvalidateRooms() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: ["rooms"] }), qc.invalidateQueries({ queryKey: ["stats"] })]);
}

export const useCreateRoom = () => {
  const onSettled = useInvalidateRooms();
  return useMutation({ mutationFn: (r: RoomInput) => api.post<Room>("/rooms", r), onSettled });
};

export const useUpdateRoom = () => {
  const onSettled = useInvalidateRooms();
  return useMutation({ mutationFn: ({ id, ...patch }: Partial<RoomInput> & { id: string }) => api.patch<Room>(`/rooms/${id}`, patch), onSettled });
};

export const useDeleteRoom = () => {
  const onSettled = useInvalidateRooms();
  return useMutation({ mutationFn: (id: string) => api.delete(`/rooms/${id}`), onSettled });
};

export const useUsage = (from: string, to: string) =>
  useQuery({
    queryKey: ["stats", from, to],
    queryFn: ({ signal }) => api.get<UsageStats>(`/stats/usage?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, signal),
  });
