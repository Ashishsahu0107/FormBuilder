import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { SkeletonCardGrid } from "@/shared/components/ui/skeleton";
import { adminService } from "@/features/admin/api/admin.service";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";

export function AdminPlansPage() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-plans"],
    queryFn: () => adminService.getPlans(),
  });

  const [name, setName] = useState("");
  const [monthlyPrice, setMonthlyPrice] = useState("29");
  const [yearlyPrice, setYearlyPrice] = useState("290");
  const [maxForms, setMaxForms] = useState("25");
  const [maxSubmissions, setMaxSubmissions] = useState("5000");

  const plans = data?.data.data || [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await adminService.createPlan({
      name: name.trim(),
      slug: name.trim().toLowerCase().replace(/\s+/g, "-"),
      monthlyPrice: Number(monthlyPrice),
      yearlyPrice: Number(yearlyPrice),
      limits: {
        maxForms: Number(maxForms),
        maxSubmissions: Number(maxSubmissions),
        maxStorageMB: 1000,
        maxTeamMembers: 5,
      },
      features: ["Custom Themes", "Webhooks", "Exports"],
    });
    setName("");
    toast.success("Plan created");
    refetch();
  };

  return (
    <AdminLayout title="Plans & Pricing">
      <div className="space-y-6">
        <form
          onSubmit={handleCreate}
          className="bg-white p-5 rounded-xl border border-gray-200 grid grid-cols-1 sm:grid-cols-7 gap-3 items-end"
        >
          <div className="sm:col-span-2 space-y-1">
            <Label className="text-xs">Plan Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Pro, Business, Enterprise..."
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Monthly ($)</Label>
            <Input
              type="number"
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Yearly ($)</Label>
            <Input
              type="number"
              value={yearlyPrice}
              onChange={(e) => setYearlyPrice(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Max Forms (-1=∞)</Label>
            <Input
              type="number"
              value={maxForms}
              onChange={(e) => setMaxForms(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Max Subs (-1=∞)</Label>
            <Input
              type="number"
              value={maxSubmissions}
              onChange={(e) => setMaxSubmissions(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
          <Button type="submit" size="sm" className="h-8 gap-1">
            <Plus className="w-3.5 h-3.5" /> Create Plan
          </Button>
        </form>

        {isLoading ? (
          <SkeletonCardGrid count={4} columnsClass="grid-cols-1 md:grid-cols-4" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {plans.map((p: any) => (
              <div
                key={p.id}
                className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-gray-900">
                    {p.name}
                  </h3>
                  <Badge variant={p.isActive ? "default" : "secondary"}>
                    {p.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <p className="text-2xl font-black text-indigo-600">
                  ${p.monthlyPrice}
                  <span className="text-xs font-normal text-gray-400">/mo</span>
                </p>
                <div className="text-xs text-gray-600 space-y-1">
                  <p>Yearly: ${p.yearlyPrice}/yr</p>
                  <p>Max Forms: {p.limits?.maxForms}</p>
                  <p>Max Submissions: {p.limits?.maxSubmissions}</p>
                  <p>Trial: {p.trialDays} days</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs"
                  onClick={async () => {
                    await adminService.updatePlan(p.id, {
                      isActive: !p.isActive,
                    });
                    refetch();
                  }}
                >
                  {p.isActive ? "Deactivate" : "Activate"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
