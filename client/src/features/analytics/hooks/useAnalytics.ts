import { useQuery } from "@tanstack/react-query";
import { analyticsService } from "../api/analytics.service";
import type { AnalyticsPeriod } from "../types/analytics.types";

export const analyticsKeys = {
  byPeriod: (period: AnalyticsPeriod) =>
    ["dashboard-analytics", period] as const,
};

export function useAnalytics(period: AnalyticsPeriod) {
  return useQuery({
    queryKey: analyticsKeys.byPeriod(period),
    queryFn: () => analyticsService.getDashboardAnalytics(period),
    staleTime: 60 * 1000,
  });
}
