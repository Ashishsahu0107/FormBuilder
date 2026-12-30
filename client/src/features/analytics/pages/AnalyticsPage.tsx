import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Download,
  Eye,
  Users,
  CheckCircle2,
  TrendingUp,
  AlertTriangle,
  Clock,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { formsService } from "@/features/forms/api/forms.service";
import { analyticsService } from "@/features/analytics/api/analytics.service";
import {
  useAdvancedAnalytics,
  useFormFieldAnalytics,
} from "@/features/analytics/hooks/useAnalytics";
import type { AdvancedAnalyticsPeriod } from "@/features/analytics/types/analytics.types";
import { Badge } from "@/shared/components/ui/badge";
import { AnalyticsBottomSections } from "../components/AnalyticsBottomSections";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Dropdown } from "@/shared/components/ui/dropdown";
import {
  Skeleton,
  SkeletonChartCard,
  SkeletonStatCard,
} from "@/shared/components/ui/skeleton";

const PIE_COLORS = ["#2563eb", "#10b981", "#f59e0b", "#6366f1", "#ec4899"];

export function AnalyticsPage() {
  const navigate = useNavigate();
  const [formId, setFormId] = useState<string>("ALL");
  const [period, setPeriod] = useState<AdvancedAnalyticsPeriod>("daily");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState<string>("ALL");
  const [exporting, setExporting] = useState<string | null>(null);

  const { data: formsRes } = useQuery({
    queryKey: ["forms-list-analytics"],
    queryFn: () => formsService.getAll({ limit: 100 }),
    staleTime: 60_000,
  });
  const forms = formsRes?.data?.data || [];

  const filterParams = {
    formId,
    period,
    startDate: period === "custom" && startDate ? startDate : undefined,
    endDate: period === "custom" && endDate ? endDate : undefined,
    status,
  };

  const { data: analytics, isLoading } = useAdvancedAnalytics(filterParams);
  const { data: fieldAnalytics, isLoading: fieldsLoading } =
    useFormFieldAnalytics(formId !== "ALL" ? formId : undefined, {
      startDate: filterParams.startDate,
      endDate: filterParams.endDate,
      status,
    });

  const summary = analytics?.summary;
  const trends = analytics?.trends || [];
  const funnel = analytics?.conversionFunnel || [];
  const abandonedSteps = analytics?.mostAbandonedSteps || [];
  const devices = analytics?.deviceBreakdown || [];
  const referrals = analytics?.referralBreakdown || [];
  const formComparison = analytics?.formComparison || [];

  const handleExport = async (format: "csv" | "xlsx" | "pdf") => {
    setExporting(format);
    try {
      await analyticsService.exportReport(format, filterParams);
      toast.success(`Exported ${format.toUpperCase()} analytics report`);
    } catch {
      toast.error("Failed to export analytics report");
    } finally {
      setExporting(null);
    }
  };

  return (
    <DashboardLayout title="Analytics & Reports">
      <div className="space-y-6">
        {/* Filters & Export Bar */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-56">
              <Dropdown
                value={formId}
                onChange={(val) => setFormId(val)}
                searchable={forms.length > 5}
                searchPlaceholder="Search forms..."
                ariaLabel="Filter by Form"
                options={[
                  { value: "ALL", label: "All Forms" },
                  ...forms.map((f: any) => ({
                    value: f.id,
                    label: f.title,
                    badge: f.status,
                  })),
                ]}
              />
            </div>

            <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50">
              {(["daily", "weekly", "monthly", "custom"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                    period === p
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            {period === "custom" && (
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-8 text-xs w-36"
                  aria-label="Start date"
                />
                <span className="text-xs text-gray-400">to</span>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-8 text-xs w-36"
                  aria-label="End date"
                />
              </div>
            )}

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Submission status filter"
              className="h-8 rounded-lg border border-gray-200 px-2.5 text-xs bg-white text-gray-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="reviewed">Reviewed</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!!exporting}
              onClick={() => handleExport("csv")}
              className="h-8 text-xs gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting === "csv" ? "Exporting..." : "CSV"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!!exporting}
              onClick={() => handleExport("xlsx")}
              className="h-8 text-xs gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              {exporting === "xlsx" ? "Exporting..." : "Excel"}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!!exporting}
              onClick={() => handleExport("pdf")}
              className="h-8 text-xs gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
            >
              <FileText className="w-3.5 h-3.5" />
              {exporting === "pdf" ? "Exporting..." : "PDF Report"}
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonStatCard key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="flex items-center justify-between text-gray-500">
                <span className="text-[11px] font-medium uppercase">
                  Total Views
                </span>
                <Eye className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-bold text-gray-900 mt-1.5">
                {(summary?.totalViews ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="flex items-center justify-between text-gray-500">
                <span className="text-[11px] font-medium uppercase">
                  Unique Visitors
                </span>
                <Users className="w-4 h-4 text-indigo-600" />
              </div>
              <p className="text-2xl font-bold text-gray-900 mt-1.5">
                {(summary?.uniqueVisitors ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="flex items-center justify-between text-gray-500">
                <span className="text-[11px] font-medium uppercase">
                  Submissions
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-blue-600 mt-1.5">
                {(summary?.totalSubmissions ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="flex items-center justify-between text-gray-500">
                <span className="text-[11px] font-medium uppercase">
                  Completion
                </span>
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-emerald-600 mt-1.5">
                {summary?.completionRate ?? 0}%
              </p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="flex items-center justify-between text-gray-500">
                <span className="text-[11px] font-medium uppercase">
                  Abandonment
                </span>
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-bold text-amber-600 mt-1.5">
                {summary?.abandonmentRate ?? 0}%
              </p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="flex items-center justify-between text-gray-500">
                <span className="text-[11px] font-medium uppercase">
                  Avg Time
                </span>
                <Clock className="w-4 h-4 text-purple-600" />
              </div>
              <p className="text-2xl font-bold text-gray-900 mt-1.5">
                {summary?.avgCompletionTimeSec ?? 0}s
              </p>
            </div>
          </div>
        )}

        {/* Trends & Funnel */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">
              Views & Submission Trends
            </h3>
            <div className="h-72 w-full">
              {isLoading ? (
                <SkeletonChartCard />
              ) : trends.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="views"
                      name="Views"
                      stroke="#6366f1"
                      fill="#e0e7ff"
                    />
                    <Area
                      type="monotone"
                      dataKey="submissions"
                      name="Submissions"
                      stroke="#2563eb"
                      fill="#bfdbfe"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-gray-400">
                  No trend data for the selected filters.
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">
              Conversion Funnel
            </h3>
            <div className="h-72 w-full">
              {isLoading ? (
                <Skeleton className="h-full w-full rounded-lg" />
              ) : funnel.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={funnel} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="stage"
                      width={96}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip />
                    <Bar dataKey="count" fill="#2563eb" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-gray-400">
                  No funnel data yet.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Device & Referral + Abandoned Steps */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">
              Device Breakdown
            </h3>
            <div className="h-56 w-full">
              {devices.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={devices}
                      dataKey="count"
                      nameKey="device"
                      cx="50%"
                      cy="50%"
                      outerRadius={76}
                      label
                    >
                      {devices.map((_entry, idx) => (
                        <Cell
                          key={idx}
                          fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-gray-400">
                  No device telemetry recorded yet.
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">
              Referral Sources
            </h3>
            {referrals.length > 0 ? (
              <div className="space-y-2.5">
                {referrals.map((r) => (
                  <div
                    key={r.referrer}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-gray-100 last:border-0"
                  >
                    <span className="font-medium text-gray-700 truncate">
                      {r.referrer}
                    </span>
                    <Badge variant="secondary">{r.count}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-44 flex items-center justify-center text-xs text-gray-400">
                No referral data recorded yet.
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">
              Most Abandoned Steps
            </h3>
            {abandonedSteps.length > 0 ? (
              <div className="space-y-2.5">
                {abandonedSteps.slice(0, 6).map((s) => (
                  <div
                    key={`${s.stepIndex}-${s.stepTitle}`}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-gray-100 last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-gray-800 truncate">
                        {s.stepTitle}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        Reached: {s.reached} • Abandoned: {s.abandoned}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="text-amber-700 border-amber-200 bg-amber-50"
                    >
                      {s.dropOffRate}% drop-off
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-44 flex items-center justify-center text-xs text-gray-400">
                No step drop-offs recorded yet.
              </div>
            )}
          </div>
        </div>

        <AnalyticsBottomSections
          formId={formId}
          fieldsLoading={fieldsLoading}
          fieldAnalytics={fieldAnalytics}
          formComparison={formComparison}
          onNavigateResponses={(id) => navigate(`/forms/${id}/submissions`)}
        />
      </div>
    </DashboardLayout>
  );
}
