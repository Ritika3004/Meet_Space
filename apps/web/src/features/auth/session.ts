import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LoginInput, RegisterInput, User } from "@meetspace/shared";
import { api, ApiError } from "../../lib/api";

export const meKey = ["me"] as const;

/** The signed-in user, or null when signed out. Never throws for a 401. */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: async ({ signal }) => {
      try {
        return await api.get<User>("/auth/me", signal);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) => api.post<User>("/auth/login", input),
    onSuccess: (user) => qc.setQueryData(meKey, user),
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterInput) => api.post<User>("/auth/register", input),
    onSuccess: (user) => qc.setQueryData(meKey, user),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>("/auth/logout"),
    onSuccess: () => {
      qc.clear(); // drop every cached response that belonged to this user
      qc.setQueryData(meKey, null);
    },
  });
}

export function useUpdateTimeZone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (timeZone: string) => api.patch<User>("/auth/me", { timeZone }),
    onSuccess: (user) => qc.setQueryData(meKey, user),
  });
}
