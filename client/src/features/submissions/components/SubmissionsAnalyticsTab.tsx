import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  SkeletonChartCard,
  SkeletonStatCard,
} from "@/shared/components/ui/skeleton";

interface SubmissionsAnalyticsTabProps {
  analytics: any;
}

export function SubmissionsAnalyticsTab({
  analytics,
}: SubmissionsAnalyticsTabProps) {
  if (!analytics) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
        </div>
        <SkeletonChartCard heightClass="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-xs border border-gray-200 p-6 text-center">
          <div className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-2">
            Total Views
          </div>
          <div className="text-3xl font-black text-gray-900">
            {analytics.views}
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-xs border border-gray-200 p-6 text-center">
          <div className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-2">
            Total Submissions
          </div>
          <div className="text-3xl font-black text-blue-600">
            {analytics.totalSubmissions}
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-xs border border-gray-200 p-6 text-center">
          <div className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-2">
            Conversion Rate
          </div>
          <div className="text-3xl font-black text-emerald-600">
            {analytics.conversionRate}%
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-xs border border-gray-200 p-6">
        <h3 className="font-bold text-gray-800 mb-6 text-sm">
          Submissions over last 30 days
        </h3>
        <div className="h-72 w-full">
          {analytics.dailySubmissions.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.dailySubmissions}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#2563eb"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400 text-sm">
              Not enough data to display chart
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
