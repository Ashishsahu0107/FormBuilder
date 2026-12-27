import { useQuery } from "@tanstack/react-query";
import { dashboardService } from "../api/dashboard.service";

export const dashboardKeys = {
  overview: ["dashboard-overview"] as const,
  activities: (limit: number) => ["dashboard-activities", limit] as const,
  recentForms: (limit: number) => ["dashboard-recent-forms", limit] as const,
};

export function useDashboardOverview() {
  return useQuery({
    queryKey: dashboardKeys.overview,
    queryFn: () => dashboardService.getOverview(),
    staleTime: 60 * 1000,
  });
}

export function useDashboardActivities(limit = 8) {
  return useQuery({
    queryKey: dashboardKeys.activities(limit),
    queryFn: () => dashboardService.getActivities(limit),
    staleTime: 60 * 1000,
  });
}
