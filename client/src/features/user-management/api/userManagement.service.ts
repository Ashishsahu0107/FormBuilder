import api from "@/shared/api/client";
import type {
  ManagedUser,
  ManagedWorkspace,
  UserQueryParams,
} from "../types/userManagement.types";

export const userManagementService = {
  getUsers: (params?: UserQueryParams) => api.get("/admin/users", { params }),
  getUserById: (id: string) => api.get<ManagedUser>(`/admin/users/${id}`),
  updateUser: (id: string, data: Record<string, unknown>) =>
    api.patch<ManagedUser>(`/admin/users/${id}`, data),
  deleteUser: (id: string) => api.delete(`/admin/users/${id}`),
  getWorkspaces: (search?: string) =>
    api.get<ManagedWorkspace[]>("/admin/workspaces", { params: { search } }),
  updateWorkspaceStatus: (id: string, status: "active" | "suspended") =>
    api.patch(`/admin/workspaces/${id}/status`, { status }),
};
