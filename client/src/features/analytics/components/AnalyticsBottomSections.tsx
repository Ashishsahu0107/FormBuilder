import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface AnalyticsBottomSectionsProps {
  formId: string;
  fieldsLoading: boolean;
  fieldAnalytics: any;
  formComparison: any[];
  onNavigateResponses: (id: string) => void;
}

export function AnalyticsBottomSections({
  formId,
  fieldsLoading,
  fieldAnalytics,
  formComparison,
  onNavigateResponses,
}: AnalyticsBottomSectionsProps) {
  return (
    <>
      {formId !== "ALL" && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-gray-900">
                Field-Wise Response Analytics
              </h3>
              <p className="text-xs text-gray-500">
                Aggregated across {fieldAnalytics?.totalSubmissions ?? 0}{" "}
                submissions (no personal respondent data exposed).
              </p>
            </div>
          </div>

          {fieldsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Skeleton className="h-48 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          ) : (fieldAnalytics?.fields || []).length === 0 ? (
            <p className="text-xs text-gray-400 py-6 text-center">
              No field response data available for this form yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(fieldAnalytics?.fields || []).map((f: any) => (
                <div
                  key={f.fieldId}
                  className="border border-gray-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900">
                        {f.label}
                      </h4>
                      <p className="text-[11px] text-gray-500">
                        {f.responseCount} responses • {f.fillRate}% fill rate
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {f.type}
                    </Badge>
                  </div>

                  {(f.kind === "choice" ||
                    f.kind === "numeric" ||
                    f.kind === "date") &&
                  (f.breakdown || []).length > 0 ? (
                    <div className="space-y-2">
                      {f.kind === "numeric" && f.stats && (
                        <div className="flex gap-3 text-[11px] text-gray-600 bg-gray-50 px-3 py-1.5 rounded-lg">
                          <span>Min: {f.stats.min}</span>
                          <span>Max: {f.stats.max}</span>
                          <span className="font-semibold text-blue-700">
                            Avg: {f.stats.avg}
                          </span>
                        </div>
                      )}
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={f.breakdown}>
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                            <YAxis
                              allowDecimals={false}
                              tick={{ fontSize: 10 }}
                            />
                            <Tooltip />
                            <Bar
                              dataKey="count"
                              fill="#2563eb"
                              radius={[4, 4, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-3">
                      {f.kind === "text"
                        ? `Average response length: ${f.avgLength ?? 0} characters`
                        : "No responses recorded for this field yet."}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h3 className="text-base font-semibold text-gray-900">
            Form Performance Comparison
          </h3>
        </div>
        {formComparison.length > 0 ? (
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
                    Unique Visitors
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Submissions
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Completion Rate
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Avg Time
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {formComparison.map((f) => (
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
                    <td className="px-5 py-3.5 text-sm text-gray-600">
                      {f.uniqueVisitors}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-semibold text-blue-600">
                      {f.submissions}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-emerald-600 font-medium">
                      {f.completionRate}%
                    </td>
                    <td className="px-5 py-3.5 text-sm text-gray-600">
                      {f.avgCompletionTimeSec}s
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onNavigateResponses(f.id)}
                      >
                        View Responses
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-gray-500">
            No forms found for the selected filters.
          </div>
        )}
      </div>
    </>
  );
}
