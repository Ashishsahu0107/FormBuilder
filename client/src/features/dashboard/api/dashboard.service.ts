import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type {
  ActivityItem,
  DashboardOverview,
  RecentFormItem,
} from "../types/dashboard.types";

export const dashboardService = {
  getOverview: () =>
    api.get<ApiResponse<DashboardOverview>>("/dashboard/overview"),

  getRecentForms: (limit = 5) =>
    api.get<ApiResponse<RecentFormItem[]>>("/dashboard/recent-forms", {
      params: { limit },
    }),

  getActivities: (limit = 10) =>
    api.get<ApiResponse<ActivityItem[]>>("/dashboard/activities", {
      params: { limit },
    }),
};
