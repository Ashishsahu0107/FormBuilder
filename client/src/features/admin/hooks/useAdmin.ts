import { useQuery } from "@tanstack/react-query";
import { adminService } from "../api/admin.service";

export const adminQueryKeys = {
  overview: ["admin", "overview"] as const,
  auditLogs: (params?: { page?: number; limit?: number; action?: string }) =>
    ["admin", "audit-logs", params] as const,
  settings: ["admin", "settings"] as const,
};

export function useAdminOverview() {
  return useQuery({
    queryKey: adminQueryKeys.overview,
    queryFn: () => adminService.getOverview().then((r) => r.data),
  });
}

export function useAdminAuditLogs(params?: {
  page?: number;
  limit?: number;
  action?: string;
}) {
  return useQuery({
    queryKey: adminQueryKeys.auditLogs(params),
    queryFn: () => adminService.getAuditLogs(params).then((r) => r.data),
  });
}
