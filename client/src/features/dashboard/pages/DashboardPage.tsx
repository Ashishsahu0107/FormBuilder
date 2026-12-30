import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  FileText,
  CheckCircle2,
  FileEdit,
  Inbox,
  Clock,
  Activity,
  Palette,
  Copy,
  Archive,
  Send,
  PlusCircle,
  BarChart3,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { dashboardService } from "@/features/dashboard/api/dashboard.service";
import { analyticsService } from "@/features/analytics/api/analytics.service";
import { useUiConfig } from "@/shared/hooks/useUiConfig";
import { Badge } from "@/shared/components/ui/badge";

function getActivityMeta(action: string) {
  const upper = action.toUpperCase();
  if (upper.includes("THEME")) {
    return {
      icon: Palette,
      badge: "bg-purple-50 text-purple-600 border-purple-100",
    };
  }
  if (upper.includes("DUPLICATE")) {
    return {
      icon: Copy,
      badge: "bg-indigo-50 text-indigo-600 border-indigo-100",
    };
  }
  if (upper.includes("ARCHIVE") || upper.includes("DELETE")) {
    return {
      icon: Archive,
      badge: "bg-rose-50 text-rose-600 border-rose-100",
    };
  }
  if (upper.includes("SUBMIT") || upper.includes("PUBLISH")) {
    return {
      icon: Send,
      badge: "bg-emerald-50 text-emerald-600 border-emerald-100",
    };
  }
  if (upper.includes("CREATE")) {
    return {
      icon: PlusCircle,
      badge: "bg-blue-50 text-blue-600 border-blue-100",
    };
  }
  return {
    icon: Activity,
    badge: "bg-blue-50 text-blue-600 border-blue-100",
  };
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { getFormStatusMeta } = useUiConfig();
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");

  const {
    data: overviewRes,
    isLoading: overviewLoading,
    isError: overviewError,
  } = useQuery({
    queryKey: ["dashboard-overview"],
    queryFn: () => dashboardService.getOverview(),
  });

  const { data: analyticsRes, isLoading: analyticsLoading } = useQuery({
    queryKey: ["dashboard-analytics", period],
    queryFn: () => analyticsService.getDashboardAnalytics(period),
  });

  const { data: activitiesRes, isLoading: activitiesLoading } = useQuery({
    queryKey: ["dashboard-activities"],
    queryFn: () => dashboardService.getActivities(8),
  });

  const overview = overviewRes?.data.data;
  const series = analyticsRes?.data.data.series || [];
  const activities = activitiesRes?.data.data || [];

  const statCards = [
    {
      label: "Total Forms",
      value: overview?.totalForms ?? 0,
      icon: FileText,
      color: "text-blue-600 bg-blue-50 ring-1 ring-blue-100",
    },
    {
      label: "Published Forms",
      value: overview?.publishedForms ?? 0,
      icon: CheckCircle2,
      color: "text-emerald-600 bg-emerald-50 ring-1 ring-emerald-100",
    },
    {
      label: "Draft Forms",
      value: overview?.draftForms ?? 0,
      icon: FileEdit,
      color: "text-amber-600 bg-amber-50 ring-1 ring-amber-100",
    },
    {
      label: "Total Submissions",
      value: overview?.totalSubmissions ?? 0,
      icon: Inbox,
      color: "text-indigo-600 bg-indigo-50 ring-1 ring-indigo-100",
    },
  ];

  return (
    <DashboardLayout title="Overview">
      <div className="flex flex-col gap-4 lg:h-[calc(100vh-8rem)] lg:overflow-hidden">
        {/* KPI Cards */}
        {overviewError ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
            Failed to load dashboard statistics. Please refresh the page.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 shrink-0">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="bg-white rounded-xl border border-gray-200/90 p-4 shadow-xs hover:shadow-md hover:border-gray-300/80 transition-all"
                >
                  {overviewLoading ? (
                    <div className="animate-pulse space-y-3">
                      <div className="h-4 w-24 bg-gray-200 rounded" />
                      <div className="h-8 w-16 bg-gray-200 rounded" />
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                          {card.label}
                        </p>
                        <p className="text-3xl font-bold text-gray-900 mt-1.5 tracking-tight">
                          {card.value.toLocaleString()}
                        </p>
                      </div>
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.color}`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Approval Progress Overview */}
        {!overviewLoading && !overviewError && overview && (
          <div className="bg-white rounded-xl border border-gray-200/90 px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3 shrink-0">
            <span className="text-xs font-semibold text-gray-700">
              Approval Progress
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["DRAFT", overview.draftForms ?? 0],
                  ["SUBMITTED", overview.submittedForms ?? 0],
                  ["UNDER_REVIEW", overview.underReviewForms ?? 0],
                  ["APPROVED", overview.approvedForms ?? 0],
                  ["REJECTED", overview.rejectedForms ?? 0],
                  ["PUBLISHED", overview.publishedForms ?? 0],
                ] as const
              ).map(([statusKey, count]) => {
                const meta = getFormStatusMeta(statusKey);
                return (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => navigate(`/forms?status=${statusKey}`)}
                    className="inline-flex items-center gap-1.5 rounded-full hover:opacity-85 transition-opacity"
                  >
                    <Badge
                      variant="outline"
                      className={`text-[11px] font-medium ${meta.badgeClass}`}
                    >
                      {meta.label}: {count}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Analytics Chart + Recent Activity */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Submissions Chart */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200/90 p-5 shadow-xs flex flex-col min-h-[280px] lg:min-h-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-gray-900 leading-tight">
                    Submissions Trend
                  </h3>
                  <p className="text-xs text-gray-500">
                    Submission volume grouped by {period} intervals
                  </p>
                </div>
              </div>
              <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50 self-start sm:self-center">
                {(["daily", "weekly", "monthly"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                      period === p
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-[220px] lg:min-h-0 w-full">
              {analyticsLoading ? (
                <div className="h-full w-full bg-gray-100 animate-pulse rounded-lg" />
              ) : series.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series}>
                    <defs>
                      <linearGradient id="subGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor="#2563eb"
                          stopOpacity={0.25}
                        />
                        <stop
                          offset="95%"
                          stopColor="#2563eb"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="submissions"
                      stroke="#2563eb"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#subGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center px-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-500 mb-3">
                    <Inbox className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold text-gray-700">
                    No submissions in this period yet
                  </p>
                  <p className="text-xs text-gray-400 mt-1 max-w-xs">
                    Publish a form to start collecting responses and viewing
                    trends here.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-white rounded-xl border border-gray-200/90 p-5 shadow-xs flex flex-col min-h-[280px] lg:min-h-0">
            <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shrink-0">
                  <Activity className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-gray-900 leading-tight">
                    Recent Activity
                  </h3>
                  <p className="text-xs text-gray-500">
                    Latest workspace events
                  </p>
                </div>
              </div>
              {activities.length > 0 && (
                <Badge
                  variant="primary"
                  className="rounded-full px-2.5 py-0.5 text-[11px]"
                >
                  {activities.length}
                </Badge>
              )}
            </div>

            <div className="flex-1 min-h-0 space-y-2 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {activitiesLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-16 bg-gray-100 rounded-xl animate-pulse"
                  />
                ))
              ) : activities.length > 0 ? (
                activities.map((act) => {
                  const meta = getActivityMeta(act.action);
                  const ActIcon = meta.icon;
                  return (
                    <div
                      key={act.id}
                      className="rounded-xl border border-gray-200/80 bg-gray-50/60 hover:bg-white hover:border-blue-200 hover:shadow-xs p-3.5 transition-all flex items-start gap-3"
                    >
                      <div
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${meta.badge}`}
                      >
                        <ActIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-gray-900 capitalize truncate">
                          {act.action.replace(/_/g, " ").toLowerCase()}
                        </p>
                        {act.details &&
                          typeof act.details.title === "string" && (
                            <p className="text-xs text-gray-600 truncate mt-0.5">
                              {act.details.title}
                            </p>
                          )}
                        <p className="text-[11px] text-gray-400 mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(act.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center py-10">
                  <Activity className="w-8 h-8 text-gray-300 mb-2" />
                  <p className="text-xs text-gray-400">
                    No recent activity logged.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
