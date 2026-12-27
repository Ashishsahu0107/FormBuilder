import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";

export function SettingsPage() {
  const { user } = useAuth();

  return (
    <DashboardLayout title="Settings">
      <div className="max-w-2xl space-y-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Account Settings</h2>
          <p className="text-sm text-gray-500">
            View your profile details and workspace role.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Full Name</Label>
            <Input value={user?.name || ""} readOnly className="bg-gray-50" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Email Address</Label>
            <Input value={user?.email || ""} readOnly className="bg-gray-50" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Workspace Role</Label>
            <div>
              <Badge variant="outline" className="text-xs">
                {user?.role?.replace(/_/g, " ") || "FORM BUILDER"}
              </Badge>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
