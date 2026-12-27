import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { dashboardService } from "@/features/dashboard/api/dashboard.service";
import { analyticsService } from "@/features/analytics/api/analytics.service";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

export function AnalyticsPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");

  const { data: overviewRes } = useQuery({
    queryKey: ["dashboard-overview"],
    queryFn: () => dashboardService.getOverview(),
  });

  const { data: analyticsRes, isLoading } = useQuery({
    queryKey: ["dashboard-analytics", period],
    queryFn: () => analyticsService.getDashboardAnalytics(period),
  });

  const overview = overviewRes?.data.data;
  const series = analyticsRes?.data.data.series || [];
  const topForms = analyticsRes?.data.data.topForms || [];

  const avgConversion =
    overview && overview.totalViews > 0
      ? ((overview.totalSubmissions / overview.totalViews) * 100).toFixed(1)
      : "0.0";

  return (
    <DashboardLayout title="Analytics">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <p className="text-xs font-medium text-gray-500 uppercase">
              Total Form Views
            </p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {(overview?.totalViews ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <p className="text-xs font-medium text-gray-500 uppercase">
              Total Submissions
            </p>
            <p className="text-2xl font-bold text-blue-600 mt-1">
              {(overview?.totalSubmissions ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <p className="text-xs font-medium text-gray-500 uppercase">
              Avg Conversion Rate
            </p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {avgConversion}%
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <h3 className="text-base font-semibold text-gray-900">
              Submissions Breakdown
            </h3>
            <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50 self-start">
              {(["daily", "weekly", "monthly"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize ${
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

          <div className="h-72 w-full">
            {isLoading ? (
              <div className="h-full bg-gray-100 animate-pulse rounded-lg" />
            ) : series.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="submissions"
                    fill="#2563eb"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-gray-400">
                No analytics data for this period.
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="text-base font-semibold text-gray-900">
              Top Performing Forms
            </h3>
          </div>
          {topForms.length > 0 ? (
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
                      Views
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Submissions
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {topForms.map((f) => (
                    <tr key={f.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3.5 text-sm font-medium text-gray-900">
                        {f.title}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="outline" className="text-xs">
                          {f.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-sm text-gray-600">
                        {f.views}
                      </td>
                      <td className="px-5 py-3.5 text-sm font-semibold text-blue-600">
                        {f.submissions}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/forms/${f.id}/submissions`)}
                          className="text-xs text-blue-600"
                        >
                          Details
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-gray-400">
              No form submission data yet.
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
