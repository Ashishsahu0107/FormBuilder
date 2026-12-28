import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { auditLogsService } from "../api/auditLogs.service";
import type {
  AuditLogFilters,
  AuditRetentionPolicy,
} from "../types/auditLogs.types";

export function useAuditLogs(filters: AuditLogFilters) {
  const queryClient = useQueryClient();

  const logsQuery = useQuery({
    queryKey: ["audit-logs", filters],
    queryFn: async () => {
      const res = await auditLogsService.getAll(filters);
      return res.data;
    },
    staleTime: 30_000,
  });

  const alertsQuery = useQuery({
    queryKey: ["audit-alerts"],
    queryFn: async () => {
      const res = await auditLogsService.getAlerts();
      return res.data.data;
    },
    staleTime: 30_000,
  });

  const retentionQuery = useQuery({
    queryKey: ["audit-retention"],
    queryFn: async () => {
      const res = await auditLogsService.getRetention();
      return res.data.data;
    },
    staleTime: 120_000,
  });

  const updateRetention = useMutation({
    mutationFn: (policy: AuditRetentionPolicy) =>
      auditLogsService.updateRetention(policy),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["audit-retention"] });
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      toast.success("Retention policy saved");
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to update retention policy",
      );
    },
  });

  const archiveLogs = useMutation({
    mutationFn: () => auditLogsService.archiveOldLogs(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      toast.success(
        `Archived ${res.data.data?.archivedCount ?? 0} historical logs`,
      );
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Archival failed");
    },
  });

  return {
    logs: logsQuery.data?.data || [],
    pagination: logsQuery.data?.pagination,
    isLoading: logsQuery.isLoading,
    alerts: alertsQuery.data?.alerts || [],
    alertMetrics: alertsQuery.data?.metrics,
    retention: retentionQuery.data,
    updateRetention: updateRetention.mutateAsync,
    isUpdatingRetention: updateRetention.isPending,
    archiveLogs: archiveLogs.mutateAsync,
    isArchiving: archiveLogs.isPending,
  };
}
