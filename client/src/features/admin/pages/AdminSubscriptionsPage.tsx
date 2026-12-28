import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { AdminTableSkeleton } from "@/features/admin/components/AdminSkeleton";
import { adminService } from "@/features/admin/api/admin.service";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

export function AdminSubscriptionsPage() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-subscriptions"],
    queryFn: () => adminService.getSubscriptions(),
  });

  const subs = data?.data.data || [];

  const handleStatus = async (id: string, status: string) => {
    await adminService.updateSubscription(id, { status });
    toast.success(`Subscription ${status}`);
    refetch();
  };

  return (
    <AdminLayout title="Subscriptions">
      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {isLoading ? (
          <div className="p-4">
            <AdminTableSkeleton columns={5} rows={6} />
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  User
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Plan
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Billing
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Status
                </th>
                <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {subs.map((s: any) => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3.5 text-xs">
                    <div className="font-medium text-gray-900">
                      {s.userId?.name || "—"}
                    </div>
                    <div className="text-gray-400">{s.userId?.email}</div>
                  </td>
                  <td className="px-5 py-3.5 text-xs font-medium">
                    {s.planId?.name || s.planId}
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    ${s.amount} / {s.billingCycle}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant="outline" className="text-xs capitalize">
                      {s.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-1">
                    {s.status !== "cancelled" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs text-red-600"
                        onClick={() => handleStatus(s.id, "cancelled")}
                      >
                        Cancel
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs text-emerald-600"
                        onClick={() => handleStatus(s.id, "active")}
                      >
                        Renew
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {subs.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-center text-xs text-gray-400"
                  >
                    No subscriptions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </AdminLayout>
  );
}
