import { useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { adminService } from "@/features/admin/api/admin.service";

export function AdminRevenuePage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-revenue"],
    queryFn: () => adminService.getRevenue(),
  });

  const rev = data?.data.data;

  return (
    <AdminLayout title="Revenue Analytics">
      {isLoading ? (
        <div className="p-8 text-center text-sm text-gray-400">
          Loading revenue analytics...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              [
                "Total Revenue",
                `$${(rev?.totalRevenue ?? 0).toLocaleString()}`,
              ],
              [
                "Monthly Revenue",
                `$${(rev?.monthlyRevenue ?? 0).toLocaleString()}`,
              ],
              [
                "Annual Revenue",
                `$${(rev?.annualRevenue ?? 0).toLocaleString()}`,
              ],
              ["MRR", `$${(rev?.mrr ?? 0).toLocaleString()}`],
              ["Paid Subscriptions", rev?.activePaidSubscriptions ?? 0],
              [
                "Refund Totals",
                `$${(rev?.refundTotals ?? 0).toLocaleString()}`,
              ],
              ["Failed Payments", rev?.failedPayments ?? 0],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs"
              >
                <p className="text-xs font-medium text-gray-500 uppercase">
                  {label}
                </p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{val}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-900">
                Plan-wise Revenue Breakdown
              </h3>
            </div>
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Plan
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Active Subscribers
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Revenue
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {(rev?.planWiseRevenue || []).map((p: any) => (
                  <tr key={p.planId}>
                    <td className="px-5 py-3.5 text-sm font-medium text-gray-900">
                      {p.planName}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-gray-600">
                      {p.subscribers}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-semibold text-indigo-600">
                      ${p.revenue}
                    </td>
                  </tr>
                ))}
                {(rev?.planWiseRevenue || []).length === 0 && (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-8 text-center text-xs text-gray-400"
                    >
                      No active plan revenue yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
