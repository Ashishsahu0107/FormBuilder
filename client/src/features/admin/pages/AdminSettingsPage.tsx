import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { adminService } from "@/features/admin/api/admin.service";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";

export function AdminSettingsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: () => adminService.getSettings(),
  });

  const [draftState, setDraftState] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const formState = draftState ?? data?.data.data ?? {};
  const setFormState = (next: any) => setDraftState(next);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminService.updateSettings(formState);
      toast.success("Platform settings saved");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <AdminLayout title="Platform Settings">
        <div className="p-8 text-center text-sm text-gray-400">Loading...</div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Platform Settings">
      <form onSubmit={handleSave} className="max-w-3xl space-y-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-4">
          <h3 className="text-sm font-bold text-gray-900">
            Branding & General
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs">Platform Name</Label>
              <Input
                value={formState.platformName || ""}
                onChange={(e) =>
                  setFormState({ ...formState, platformName: e.target.value })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Max Upload Size (MB)</Label>
              <Input
                type="number"
                value={formState.maxUploadSizeMB ?? 10}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    maxUploadSizeMB: Number(e.target.value),
                  })
                }
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-2 text-xs">
            <label className="flex items-center justify-between cursor-pointer">
              <span>Allow Public User Registration</span>
              <input
                type="checkbox"
                checked={formState.allowRegistration ?? true}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    allowRegistration: e.target.checked,
                  })
                }
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-amber-700 font-medium">
                Maintenance Mode
              </span>
              <input
                type="checkbox"
                checked={!!formState.maintenanceMode}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    maintenanceMode: e.target.checked,
                  })
                }
              />
            </label>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-4">
          <h3 className="text-sm font-bold text-gray-900">
            Payment Providers (Encrypted Storage)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs">Stripe Public Key</Label>
              <Input
                value={formState.stripePublicKey || ""}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    stripePublicKey: e.target.value,
                  })
                }
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">
                Stripe Secret Key ({formState.stripeSecretMasked || "Not set"})
              </Label>
              <Input
                type="password"
                value={formState.stripeSecret || ""}
                onChange={(e) =>
                  setFormState({ ...formState, stripeSecret: e.target.value })
                }
                placeholder="Enter new secret to update"
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Razorpay Key ID</Label>
              <Input
                value={formState.razorpayKeyId || ""}
                onChange={(e) =>
                  setFormState({ ...formState, razorpayKeyId: e.target.value })
                }
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">
                Razorpay Secret ({formState.razorpaySecretMasked || "Not set"})
              </Label>
              <Input
                type="password"
                value={formState.razorpaySecret || ""}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    razorpaySecret: e.target.value,
                  })
                }
                placeholder="Enter new secret to update"
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>
        </div>

        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save Platform Settings"}
        </Button>
      </form>
    </AdminLayout>
  );
}
