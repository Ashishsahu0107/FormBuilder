import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { RotateCcw } from "lucide-react";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { AdminTableSkeleton } from "@/features/admin/components/AdminSkeleton";
import { adminService } from "@/features/admin/api/admin.service";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

export function AdminPaymentsPage() {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-payments", statusFilter],
    queryFn: () =>
      adminService.getPayments(
        statusFilter !== "ALL" ? statusFilter : undefined,
      ),
  });

  const payments = data?.data.data || [];

  const handleRefund = async (p: any) => {
    if (!window.confirm(`Refund $${p.amount} for ${p.invoiceNumber}?`)) return;
    try {
      await adminService.refundPayment(p.id);
      toast.success("Payment refunded");
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Refund failed");
    }
  };

  return (
    <AdminLayout title="Payments & Invoices">
      <div className="space-y-5">
        <div className="flex gap-2">
          {["ALL", "success", "pending", "failed", "refunded"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border capitalize ${
                statusFilter === s
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-gray-600 border-gray-200"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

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
                    Invoice
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    User
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Provider
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Amount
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
                {payments.map((p: any) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3.5 text-xs font-mono">
                      {p.invoiceNumber}
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      {p.userId?.email || p.userId}
                    </td>
                    <td className="px-5 py-3.5 text-xs capitalize">
                      {p.provider}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold">
                      ${p.amount} {p.currency}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="outline" className="text-xs capitalize">
                        {p.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {p.status === "success" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRefund(p)}
                          className="h-7 text-xs gap-1 text-red-600"
                        >
                          <RotateCcw className="w-3 h-3" /> Refund
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-xs text-gray-400"
                    >
                      No payments recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
