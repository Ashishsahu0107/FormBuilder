import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type {
  AnalyticsPeriod,
  DashboardAnalytics,
} from "../types/analytics.types";

export const analyticsService = {
  getDashboardAnalytics: (period: AnalyticsPeriod) =>
    api.get<ApiResponse<DashboardAnalytics>>("/dashboard/analytics", {
      params: { period },
    }),
};
