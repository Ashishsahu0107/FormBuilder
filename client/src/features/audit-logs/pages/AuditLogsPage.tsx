import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  ShieldAlert,
  Search,
  Download,
  FileSpreadsheet,
  FileText,
  Clock,
  Table as TableIcon,
  ListTree,
  Archive,
  Eye,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  X,
} from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { useUiConfig } from "@/shared/hooks/useUiConfig";
import { formsService } from "@/features/forms/api/forms.service";
import { auditLogsService } from "../api/auditLogs.service";
import { useAuditLogs } from "../hooks/useAuditLogs";
import type { AuditLogItem } from "../types/auditLogs.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Pagination } from "@/shared/components/ui/pagination";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { AuditLogDrawerAndModal } from "../components/AuditLogDrawerAndModal";
import { AuditLogTimeline } from "../components/AuditLogTimeline";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

const MODULES = [
  "ALL",
  "auth",
  "forms",
  "form_builder",
  "publishing",
  "access",
  "submissions",
  "payments",
  "data_transfer",
  "team",
  "automations",
  "admin",
  "security",
];

export function AuditLogsPage() {
  const { can } = useUiConfig();
  const isAdmin = can("canManageRetention");

  const [viewMode, setViewMode] = useState<"table" | "timeline">("table");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [formFilter, setFormFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);
  const [retentionOpen, setRetentionOpen] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);

  const [retentionDays, setRetentionDays] = useState(365);
  const [archiveAfterDays, setArchiveAfterDays] = useState(90);
  const [autoArchiveEnabled, setAutoArchiveEnabled] = useState(true);

  const { data: formsRes } = useQuery({
    queryKey: ["forms-list-audit"],
    queryFn: () => formsService.getAll({ limit: 100 }),
    staleTime: 60_000,
  });
  const forms = formsRes?.data?.data || [];

  const filters = {
    page,
    limit: 20,
    search: search.trim() || undefined,
    module: moduleFilter !== "ALL" ? moduleFilter : undefined,
    formId: formFilter !== "ALL" ? formFilter : undefined,
    status: statusFilter !== "ALL" ? statusFilter : undefined,
    severity: severityFilter !== "ALL" ? severityFilter : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  };

  const {
    logs,
    pagination,
    isLoading,
    alerts,
    alertMetrics,
    retention,
    updateRetention,
    isUpdatingRetention,
    archiveLogs,
    isArchiving,
  } = useAuditLogs(filters);

  const handleOpenRetention = () => {
    if (retention) {
      setRetentionDays(retention.retentionDays);
      setArchiveAfterDays(retention.archiveAfterDays);
      setAutoArchiveEnabled(retention.autoArchiveEnabled);
    }
    setRetentionOpen(true);
  };

  const handleExport = async (format: "csv" | "xlsx" | "pdf") => {
    setExporting(format);
    try {
      await auditLogsService.exportReport(format, filters);
      toast.success(`Exported ${format.toUpperCase()} audit report`);
    } catch {
      toast.error("Failed to export audit report");
    } finally {
      setExporting(null);
    }
  };

  return (
    <DashboardLayout title="Audit Trail & Activity Logs">
      <div className="space-y-6">
        {/* KPI Dashboard Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase text-gray-500">
              Total Matching Events
            </p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {(pagination?.total ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase text-amber-600">
              Failed Logins (24h)
            </p>
            <p className="text-2xl font-bold text-amber-600 mt-1">
              {alertMetrics?.failedLogins24h ?? 0}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase text-red-600">
              Unauthorized Attempts (24h)
            </p>
            <p className="text-2xl font-bold text-red-600 mt-1">
              {alertMetrics?.unauthorized24h ?? 0}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium uppercase text-gray-500">
                Retention Policy
              </p>
              <p className="text-lg font-bold text-gray-900 mt-1">
                {retention?.retentionDays ?? 365} days
              </p>
            </div>
            {isAdmin && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleOpenRetention}
                className="h-8 text-xs gap-1"
              >
                <Archive className="w-3.5 h-3.5" /> Policy
              </Button>
            )}
          </div>
        </div>

        {/* Security Alerts Banner */}
        {alerts.length > 0 && (
          <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-bold text-amber-900">
                  Recent Security Alerts ({alerts.length})
                </h3>
                <p className="text-xs text-amber-800 mt-0.5">
                  Latest: {alerts[0].action} — {alerts[0].description} (
                  {new Date(alerts[0].createdAt).toLocaleString()})
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSelectedLog(alerts[0])}
              className="h-8 text-xs bg-white border-amber-300 text-amber-900 shrink-0"
            >
              Inspect Latest
            </Button>
          </div>
        )}

        {/* Filters & Export Toolbar */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search action, description, actor..."
                className="pl-9 h-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50">
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md flex items-center gap-1 ${
                    viewMode === "table"
                      ? "bg-blue-600 text-white"
                      : "text-gray-600"
                  }`}
                >
                  <TableIcon className="w-3.5 h-3.5" /> Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("timeline")}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md flex items-center gap-1 ${
                    viewMode === "timeline"
                      ? "bg-blue-600 text-white"
                      : "text-gray-600"
                  }`}
                >
                  <ListTree className="w-3.5 h-3.5" /> Timeline
                </button>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!!exporting}
                onClick={() => handleExport("csv")}
                className="h-8 text-xs gap-1"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!!exporting}
                onClick={() => handleExport("xlsx")}
                className="h-8 text-xs gap-1"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Excel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!!exporting}
                onClick={() => handleExport("pdf")}
                className="h-8 text-xs gap-1 bg-blue-600 hover:bg-blue-700 text-white"
              >
                <FileText className="w-3.5 h-3.5" /> PDF
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 border-t border-gray-100">
            <select
              value={moduleFilter}
              onChange={(e) => {
                setModuleFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by module"
              className="h-8 rounded-lg border border-gray-200 px-2.5 text-xs bg-white"
            >
              {MODULES.map((m) => (
                <option key={m} value={m}>
                  {m === "ALL" ? "All Modules" : m}
                </option>
              ))}
            </select>

            <select
              value={formFilter}
              onChange={(e) => {
                setFormFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by form"
              className="h-8 rounded-lg border border-gray-200 px-2.5 text-xs bg-white"
            >
              <option value="ALL">All Forms</option>
              {forms.map((f: any) => (
                <option key={f.id} value={f.id}>
                  {f.title}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="h-8 rounded-lg border border-gray-200 px-2.5 text-xs bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="success">Success</option>
              <option value="failure">Failure</option>
            </select>

            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by severity"
              className="h-8 rounded-lg border border-gray-200 px-2.5 text-xs bg-white"
            >
              <option value="ALL">All Severities</option>
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
            </select>

            <div className="flex items-center gap-1.5 col-span-2 sm:col-span-1">
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 text-xs"
                aria-label="Start date"
              />
              <Input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 text-xs"
                aria-label="End date"
              />
            </div>
          </div>
        </div>

        {/* Table or Timeline View */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-500">
              No audit events match the selected filters.
            </div>
          ) : viewMode === "table" ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase">
                      Timestamp
                    </th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase">
                      Module & Action
                    </th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase">
                      Description
                    </th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase">
                      Actor
                    </th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase">
                      Status
                    </th>
                    <th className="px-4 py-3 text-right text-[11px] font-semibold text-gray-500 uppercase">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {logs.map((log) => (
                    <tr
                      key={log._id}
                      onClick={() => setSelectedLog(log)}
                      className="hover:bg-gray-50/80 cursor-pointer text-xs"
                    >
                      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px]">
                            {log.module || "forms"}
                          </Badge>
                          <span className="font-semibold text-gray-900">
                            {log.action}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-700 max-w-xs truncate">
                        {log.description || `${log.action} on ${log.resource}`}
                      </td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-[11px] truncate max-w-[160px]">
                        {log.actorEmail || log.userId || "system"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {log.status === "failure" ? (
                          <Badge
                            variant="destructive"
                            className="text-[10px] gap-1"
                          >
                            <XCircle className="w-3 h-3" /> Failure
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="text-[10px] gap-1 bg-emerald-50 text-emerald-700 border-emerald-200"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Success
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLog(log);
                          }}
                          className="h-7 px-2 text-xs gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" /> View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <AuditLogTimeline logs={logs} onSelectLog={setSelectedLog} />
          )}

          {pagination && pagination.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-gray-100 flex justify-end">
              <Pagination
                page={page}
                totalPages={pagination.totalPages}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      </div>

      <AuditLogDrawerAndModal
        selectedLog={selectedLog}
        onCloseDrawer={() => setSelectedLog(null)}
        retentionOpen={retentionOpen}
        onRetentionOpenChange={setRetentionOpen}
        retentionDays={retentionDays}
        onRetentionDaysChange={setRetentionDays}
        archiveAfterDays={archiveAfterDays}
        onArchiveAfterDaysChange={setArchiveAfterDays}
        autoArchiveEnabled={autoArchiveEnabled}
        onAutoArchiveEnabledChange={setAutoArchiveEnabled}
        isArchiving={isArchiving}
        isUpdatingRetention={isUpdatingRetention}
        onArchiveLogs={() => archiveLogs()}
        onUpdateRetention={updateRetention}
      />
    </DashboardLayout>
  );
}
