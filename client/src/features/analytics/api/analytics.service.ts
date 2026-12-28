import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type {
  AdvancedAnalyticsData,
  AnalyticsFilterParams,
  AnalyticsPeriod,
  DashboardAnalytics,
  FormFieldAnalyticsResponse,
} from "../types/analytics.types";

export const analyticsService = {
  getDashboardAnalytics: (period: AnalyticsPeriod) =>
    api.get<ApiResponse<DashboardAnalytics>>("/dashboard/analytics", {
      params: { period },
    }),

  getAdvancedOverview: (params: AnalyticsFilterParams) =>
    api.get<ApiResponse<AdvancedAnalyticsData>>("/analytics/overview", {
      params,
    }),

  getFieldAnalytics: (
    formId: string,
    params?: { startDate?: string; endDate?: string; status?: string },
  ) =>
    api.get<ApiResponse<FormFieldAnalyticsResponse>>(
      `/analytics/forms/${formId}/fields`,
      { params },
    ),

  exportReport: async (
    format: "csv" | "xlsx" | "pdf",
    params: AnalyticsFilterParams,
  ) => {
    const res = await api.get("/analytics/export", {
      params: { ...params, format },
      responseType: "blob",
    });
    const blob = new Blob([res.data]);
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `formflow-analytics-report.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};
