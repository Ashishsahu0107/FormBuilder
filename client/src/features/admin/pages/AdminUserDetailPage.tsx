import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowLeft } from "lucide-react";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { adminService } from "@/features/admin/api/admin.service";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";

export function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-user-detail", id],
    queryFn: () => adminService.getUserById(id!),
    enabled: !!id,
  });

  const { data: plansRes } = useQuery({
    queryKey: ["admin-plans"],
    queryFn: () => adminService.getPlans(),
  });

  const detail = data?.data.data;
  const plans = plansRes?.data.data || [];

  const handleRoleChange = async (role: string) => {
    try {
      await adminService.updateUser(id!, { role });
      toast.success("Role updated");
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update role");
    }
  };

  const handlePlanChange = async (planId: string) => {
    try {
      await adminService.updateUser(id!, { planId });
      toast.success("Subscription plan updated");
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to change plan");
    }
  };

  if (isLoading) {
    return (
      <AdminLayout title="User Details">
        <div className="p-8 text-center text-sm text-gray-500">Loading...</div>
      </AdminLayout>
    );
  }

  if (!detail?.user) {
    return (
      <AdminLayout title="User Details">
        <div className="p-8 text-center text-sm text-red-500">
          User not found
        </div>
      </AdminLayout>
    );
  }

  const { user, stats, forms, payments } = detail;

  return (
    <AdminLayout title={`User: ${user.name}`}>
      <div className="space-y-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/admin/users")}
          className="gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Users
        </Button>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-3">
            <h3 className="text-xs font-bold uppercase text-gray-500">
              Account
            </h3>
            <p className="text-base font-bold text-gray-900">{user.name}</p>
            <p className="text-xs text-gray-500">{user.email}</p>
            <div className="space-y-1 pt-2">
              <label className="text-xs font-medium text-gray-600 block">
                Role
              </label>
              <select
                value={user.role}
                onChange={(e) => handleRoleChange(e.target.value)}
                className="w-full h-8 rounded border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                <option value="ADMIN">ADMIN</option>
                <option value="SUPPORT_ADMIN">SUPPORT_ADMIN</option>
                <option value="FINANCE_ADMIN">FINANCE_ADMIN</option>
                <option value="FORM_BUILDER">FORM_BUILDER</option>
                <option value="USER">USER</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-600 block">
                Assigned Plan
              </label>
              <select
                value={user.planId || ""}
                onChange={(e) => handlePlanChange(e.target.value)}
                className="w-full h-8 rounded border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="">Select plan...</option>
                {plans.map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (${p.monthlyPrice}/mo)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-2">
            <h3 className="text-xs font-bold uppercase text-gray-500">Usage</h3>
            <p className="text-sm">
              Forms Created: <strong>{stats.formCount}</strong>
            </p>
            <p className="text-sm">
              Total Submissions: <strong>{stats.submissionCount}</strong>
            </p>
            <div className="pt-2">
              <Badge variant={user.isSuspended ? "destructive" : "default"}>
                {user.isSuspended ? "Suspended" : "Active"}
              </Badge>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-2">
            <h3 className="text-xs font-bold uppercase text-gray-500">
              Payment History ({payments.length})
            </h3>
            <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
              {payments.map((p: any) => (
                <div
                  key={p.id}
                  className="flex justify-between p-2 rounded bg-gray-50"
                >
                  <span>{p.invoiceNumber}</span>
                  <span className="font-semibold">
                    ${p.amount} ({p.status})
                  </span>
                </div>
              ))}
              {payments.length === 0 && (
                <p className="text-gray-400">No payments yet.</p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200">
          <h3 className="text-xs font-bold uppercase text-gray-500 mb-3">
            User Forms ({forms.length})
          </h3>
          <div className="divide-y divide-gray-100 text-xs">
            {forms.map((f: any) => (
              <div key={f._id} className="py-2.5 flex justify-between">
                <span className="font-medium text-gray-900">{f.title}</span>
                <span className="text-gray-500">
                  {f.status} • {f.responseCount || 0} responses
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
