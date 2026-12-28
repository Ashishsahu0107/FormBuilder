import { useQuery } from "@tanstack/react-query";
import { analyticsService } from "../api/analytics.service";
import type {
  AnalyticsFilterParams,
  AnalyticsPeriod,
} from "../types/analytics.types";

export const analyticsKeys = {
  byPeriod: (period: AnalyticsPeriod) =>
    ["dashboard-analytics", period] as const,
  advanced: (params: AnalyticsFilterParams) =>
    ["advanced-analytics", params] as const,
  fieldBreakdown: (
    formId: string,
    params?: { startDate?: string; endDate?: string; status?: string },
  ) => ["field-analytics", formId, params] as const,
};

export function useAnalytics(period: AnalyticsPeriod) {
  return useQuery({
    queryKey: analyticsKeys.byPeriod(period),
    queryFn: () => analyticsService.getDashboardAnalytics(period),
    staleTime: 60 * 1000,
  });
}

export function useAdvancedAnalytics(params: AnalyticsFilterParams) {
  return useQuery({
    queryKey: analyticsKeys.advanced(params),
    queryFn: async () => {
      const res = await analyticsService.getAdvancedOverview(params);
      return res.data.data;
    },
    staleTime: 60 * 1000,
  });
}

export function useFormFieldAnalytics(
  formId: string | undefined,
  params?: { startDate?: string; endDate?: string; status?: string },
) {
  return useQuery({
    queryKey: analyticsKeys.fieldBreakdown(formId || "", params),
    queryFn: async () => {
      const res = await analyticsService.getFieldAnalytics(formId!, params);
      return res.data.data;
    },
    enabled: Boolean(formId && formId !== "ALL"),
    staleTime: 60 * 1000,
  });
}
