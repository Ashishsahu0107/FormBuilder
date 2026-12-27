import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { userManagementService } from "../api/userManagement.service";
import type { UserQueryParams } from "../types/userManagement.types";

export const userManagementQueryKeys = {
  users: (params?: UserQueryParams) =>
    ["user-management", "users", params] as const,
  user: (id: string) => ["user-management", "user", id] as const,
  workspaces: (search?: string) =>
    ["user-management", "workspaces", search] as const,
};

export function useManagedUsers(params?: UserQueryParams) {
  return useQuery({
    queryKey: userManagementQueryKeys.users(params),
    queryFn: () => userManagementService.getUsers(params).then((r) => r.data),
  });
}

export function useManagedUser(id?: string) {
  return useQuery({
    queryKey: userManagementQueryKeys.user(id || ""),
    queryFn: () => userManagementService.getUserById(id!).then((r) => r.data),
    enabled: Boolean(id),
  });
}

export function useUpdateManagedUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      userManagementService.updateUser(id, data).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-management"] });
    },
  });
}

export function useManagedWorkspaces(search?: string) {
  return useQuery({
    queryKey: userManagementQueryKeys.workspaces(search),
    queryFn: () =>
      userManagementService.getWorkspaces(search).then((r) => r.data),
  });
}
