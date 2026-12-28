import api from "@/shared/api/client";
import type { ApiResponse, PaginatedResponse } from "@/shared/types/api.types";
import type {
  AuditAlertsResponse,
  AuditLogFilters,
  AuditLogItem,
  AuditRetentionPolicy,
} from "../types/auditLogs.types";

export const auditLogsService = {
  getAll: (params: AuditLogFilters) =>
    api.get<PaginatedResponse<AuditLogItem>>("/audit-logs", { params }),

  getAlerts: () =>
    api.get<ApiResponse<AuditAlertsResponse>>("/audit-logs/alerts"),

  getRetention: () =>
    api.get<ApiResponse<AuditRetentionPolicy>>("/audit-logs/retention"),

  updateRetention: (payload: AuditRetentionPolicy) =>
    api.patch<ApiResponse<AuditRetentionPolicy>>(
      "/audit-logs/retention",
      payload,
    ),

  archiveOldLogs: () =>
    api.post<ApiResponse<{ archivedCount: number }>>("/audit-logs/archive"),

  exportReport: async (
    format: "csv" | "xlsx" | "pdf",
    params: AuditLogFilters,
  ) => {
    const res = await api.get("/audit-logs/export", {
      params: { ...params, format },
      responseType: "blob",
    });
    const blob = new Blob([res.data]);
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-trail-report.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};
