import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  FileText,
  CheckCircle2,
  FileEdit,
  Inbox,
  Plus,
  ArrowUpRight,
  Clock,
  Activity,
  Eye,
  Share2,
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
import { dashboardService } from "@/features/dashboard/services/dashboard.service";
import { CreateFormDialog } from "@/features/dashboard/components/CreateFormDialog";
import { ShareDialog } from "@/features/form-builder/components/ShareDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export function DashboardPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  const [createOpen, setCreateOpen] = useState(false);
  const [shareSlug, setShareSlug] = useState<string | null>(null);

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
    queryFn: () => dashboardService.getAnalytics(period),
  });

  const { data: recentFormsRes, isLoading: recentLoading } = useQuery({
    queryKey: ["dashboard-recent-forms"],
    queryFn: () => dashboardService.getRecentForms(5),
  });

  const { data: activitiesRes, isLoading: activitiesLoading } = useQuery({
    queryKey: ["dashboard-activities"],
    queryFn: () => dashboardService.getActivities(8),
  });

  const overview = overviewRes?.data.data;
  const series = analyticsRes?.data.data.series || [];
  const recentForms = recentFormsRes?.data.data || [];
  const activities = activitiesRes?.data.data || [];

  const statCards = [
    {
      label: "Total Forms",
      value: overview?.totalForms ?? 0,
      icon: FileText,
      color: "text-blue-600 bg-blue-50",
    },
    {
      label: "Published Forms",
      value: overview?.publishedForms ?? 0,
      icon: CheckCircle2,
      color: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Draft Forms",
      value: overview?.draftForms ?? 0,
      icon: FileEdit,
      color: "text-amber-600 bg-amber-50",
    },
    {
      label: "Total Submissions",
      value: overview?.totalSubmissions ?? 0,
      icon: Inbox,
      color: "text-purple-600 bg-purple-50",
    },
  ];

  return (
    <DashboardLayout title="Overview">
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              Dashboard Overview
            </h2>
            <p className="text-sm text-gray-500">
              Real-time metrics across your forms and submissions.
            </p>
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            className="gap-2 bg-blue-600 hover:bg-blue-700 text-white self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" /> Create Form
          </Button>
        </div>

        {/* KPI Cards */}
        {overviewError ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
            Failed to load dashboard statistics. Please refresh the page.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs"
                >
                  {overviewLoading ? (
                    <div className="animate-pulse space-y-3">
                      <div className="h-4 w-24 bg-gray-200 rounded" />
                      <div className="h-8 w-16 bg-gray-200 rounded" />
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {card.label}
                        </p>
                        <p className="text-2xl font-bold text-gray-900 mt-1">
                          {card.value.toLocaleString()}
                        </p>
                      </div>
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center ${card.color}`}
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

        {/* Analytics Chart + Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Submissions Chart */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-semibold text-gray-900">
                  Submissions Trend
                </h3>
                <p className="text-xs text-gray-500">
                  Submission volume grouped by {period} intervals
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50 self-start">
                {(["daily", "weekly", "monthly"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                      period === p
                        ? "bg-white text-gray-900 shadow-xs"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-64 w-full">
              {analyticsLoading ? (
                <div className="h-full w-full bg-gray-100 animate-pulse rounded-lg" />
              ) : series.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series}>
                    <defs>
                      <linearGradient
                        id="subGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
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
                <div className="h-full flex items-center justify-center text-sm text-gray-400">
                  No submissions recorded in this period yet.
                </div>
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-600" />
                Recent Activity
              </h3>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto max-h-64">
              {activitiesLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-10 bg-gray-100 rounded animate-pulse"
                  />
                ))
              ) : activities.length > 0 ? (
                activities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-start gap-3 text-xs border-b border-gray-100 pb-2.5 last:border-0"
                  >
                    <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-gray-800 font-medium">
                        {act.action.replace(/_/g, " ")}
                      </p>
                      {act.details && typeof act.details.title === "string" && (
                        <p className="text-gray-500 truncate">
                          {act.details.title}
                        </p>
                      )}
                      <p className="text-[11px] text-gray-400 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(act.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-gray-400 text-center py-8">
                  No recent activity logged.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Recent Forms Table */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-base font-semibold text-gray-900">
              Recent Forms
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/forms")}
              className="text-xs text-blue-600 gap-1"
            >
              View All <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          {recentLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-10 bg-gray-100 rounded animate-pulse"
                />
              ))}
            </div>
          ) : recentForms.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Form
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Status
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Responses
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Updated
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {recentForms.map((form) => (
                    <tr key={form.id} className="hover:bg-gray-50">
                      <td
                        className="px-5 py-3.5 cursor-pointer"
                        onClick={() => navigate(`/forms/${form.id}/builder`)}
                      >
                        <div className="text-sm font-medium text-gray-900">
                          {form.title}
                        </div>
                        <div className="text-xs text-gray-400">
                          /{form.slug}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="outline" className="text-xs">
                          {form.status.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-sm text-gray-600">
                        {form.submissionCount}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-gray-500">
                        {new Date(form.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {form.status === "ACTIVE" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setShareSlug(form.slug)}
                              title="Share"
                            >
                              <Share2 className="w-4 h-4 text-emerald-600" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              navigate(`/forms/${form.id}/submissions`)
                            }
                            title="Submissions"
                          >
                            <Inbox className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              navigate(`/forms/${form.id}/preview`)
                            }
                            title="Preview"
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No Forms Yet"
              description="Create your first form to start collecting responses."
              actionLabel="Create Form"
              onAction={() => setCreateOpen(true)}
            />
          )}
        </div>
      </div>

      <CreateFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      {shareSlug && (
        <ShareDialog
          formSlug={shareSlug}
          isOpen={true}
          onClose={() => setShareSlug(null)}
        />
      )}
    </DashboardLayout>
  );
}
