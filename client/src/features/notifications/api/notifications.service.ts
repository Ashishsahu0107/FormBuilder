import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type { NotificationsPayload } from "../types/notifications.types";

export const notificationsService = {
  getAll: () =>
    api.get<ApiResponse<NotificationsPayload>>("/dashboard/notifications"),
  markRead: (id: string) =>
    api.patch<ApiResponse<null>>(`/dashboard/notifications/${id}/read`),
  markAllRead: () =>
    api.patch<ApiResponse<null>>("/dashboard/notifications/read-all"),
};
