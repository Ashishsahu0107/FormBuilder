import { useQuery } from "@tanstack/react-query";
import { Users, Shield } from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { teamService } from "@/features/team/api/team.service";
import { Badge } from "@/shared/components/ui/badge";
import { EmptyState } from "@/shared/components/ui/empty-state";

export function TeamPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard-team"],
    queryFn: () => teamService.getTeam(),
  });

  const members = data?.data.data || [];

  return (
    <DashboardLayout title="Team">
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Team Members</h2>
          <p className="text-sm text-gray-500">
            Users and roles with access to this Form Builder workspace.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          {isError ? (
            <div className="p-8 text-center text-sm text-red-600">
              Failed to load team members.
            </div>
          ) : isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-gray-100 rounded animate-pulse"
                />
              ))}
            </div>
          ) : members.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Member
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Role
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Status
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Joined
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {members.map((m) => (
                    <tr key={m.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-700 font-semibold text-xs flex items-center justify-center">
                            {m.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {m.name}
                            </div>
                            <div className="text-xs text-gray-500">
                              {m.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant="outline" className="text-xs gap-1">
                          <Shield className="w-3 h-3" />
                          {m.role.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <Badge
                          variant={m.isActive ? "default" : "secondary"}
                          className="text-xs"
                        >
                          {m.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 text-xs text-gray-500">
                        {m.createdAt
                          ? new Date(m.createdAt).toLocaleDateString()
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No Team Members"
              description="No users found in this workspace."
              icon={Users}
            />
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
