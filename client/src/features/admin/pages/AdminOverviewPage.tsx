import { useQuery } from "@tanstack/react-query";
import {
  Users,
  UserCheck,
  Building2,
  FileText,
  Globe,
  Inbox,
  Repeat,
  DollarSign,
  TrendingUp,
  XCircle,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { adminService } from "@/features/admin/api/admin.service";

export function AdminOverviewPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => adminService.getOverview(),
  });

  const kpis = data?.data.data?.kpis;
  const charts = data?.data.data?.charts;

  const cards = [
    {
      label: "Total Users",
      value: kpis?.totalUsers ?? 0,
      icon: Users,
      color: "text-blue-600 bg-blue-50",
    },
    {
      label: "Active Users",
      value: kpis?.activeUsers ?? 0,
      icon: UserCheck,
      color: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Total Workspaces",
      value: kpis?.totalWorkspaces ?? 0,
      icon: Building2,
      color: "text-indigo-600 bg-indigo-50",
    },
    {
      label: "Total Forms",
      value: kpis?.totalForms ?? 0,
      icon: FileText,
      color: "text-slate-700 bg-slate-100",
    },
    {
      label: "Published Forms",
      value: kpis?.publishedForms ?? 0,
      icon: Globe,
      color: "text-cyan-600 bg-cyan-50",
    },
    {
      label: "Total Submissions",
      value: kpis?.totalSubmissions ?? 0,
      icon: Inbox,
      color: "text-purple-600 bg-purple-50",
    },
    {
      label: "Active Subscriptions",
      value: kpis?.activeSubscriptions ?? 0,
      icon: Repeat,
      color: "text-teal-600 bg-teal-50",
    },
    {
      label: "MRR",
      value: `$${(kpis?.mrr ?? 0).toLocaleString()}`,
      icon: TrendingUp,
      color: "text-green-600 bg-green-50",
    },
    {
      label: "Total Revenue",
      value: `$${(kpis?.totalRevenue ?? 0).toLocaleString()}`,
      icon: DollarSign,
      color: "text-amber-600 bg-amber-50",
    },
    {
      label: "Cancelled Subs",
      value: kpis?.cancelledSubscriptions ?? 0,
      icon: XCircle,
      color: "text-red-600 bg-red-50",
    },
  ];

  return (
    <AdminLayout title="Platform Overview">
      <div className="space-y-6">
        {isError ? (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
            Failed to load platform overview.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {cards.map((c) => {
              const Icon = c.icon;
              return (
                <div
                  key={c.label}
                  className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs"
                >
                  {isLoading ? (
                    <div className="h-12 bg-gray-100 animate-pulse rounded" />
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-gray-500 uppercase">
                          {c.label}
                        </p>
                        <p className="text-xl font-bold text-gray-900 mt-1">
                          {c.value}
                        </p>
                      </div>
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${c.color}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">
              Monthly Revenue ($)
            </h3>
            <div className="h-55">
              {(charts?.revenueSeries || []).length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.revenueSeries}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="revenue"
                      fill="#4f46e5"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-gray-400">
                  No revenue data recorded yet
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">
              User Growth
            </h3>
            <div className="h-64">
              {(charts?.userGrowth || []).length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.userGrowth}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#059669"
                      fill="#d1fae5"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-gray-400">
                  No user growth data yet
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">
            Platform Submissions Trend
          </h3>
          <div className="h-55">
            {(charts?.submissionsSeries || []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.submissionsSeries}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-gray-400">
                No submissions recorded yet
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
