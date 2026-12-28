import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Search, Ban, CheckCircle } from "lucide-react";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { AdminTableSkeleton } from "@/features/admin/components/AdminSkeleton";
import { adminService } from "@/features/admin/api/admin.service";
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";

export function AdminWorkspacesPage() {
  const [search, setSearch] = useState("");
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-workspaces", search],
    queryFn: () => adminService.getWorkspaces(search.trim() || undefined),
  });

  const workspaces = data?.data.data || [];

  const handleToggle = async (ws: any) => {
    const next = ws.status === "suspended" ? "active" : "suspended";
    await adminService.updateWorkspaceStatus(ws.id, next);
    toast.success(`Workspace ${next}`);
    refetch();
  };

  return (
    <AdminLayout title="Workspace Management">
      <div className="space-y-5">
        <div className="bg-white p-4 rounded-xl border border-gray-200">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search workspaces..."
              className="pl-9 h-9 text-xs"
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
          {isLoading ? (
            <div className="p-4">
              <AdminTableSkeleton columns={5} rows={5} />
            </div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Workspace
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Owner
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Forms / Subs
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Status
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {workspaces.map((ws: any) => (
                  <tr key={ws.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3.5">
                      <div className="text-sm font-medium text-gray-900">
                        {ws.name}
                      </div>
                      <div className="text-xs text-gray-400">/{ws.slug}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-gray-600">
                      {ws.ownerId?.name || "—"} ({ws.ownerId?.email || "—"})
                    </td>
                    <td className="px-5 py-3.5 text-xs text-gray-600">
                      {ws.formCount} forms • {ws.submissionCount} submissions
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={
                          ws.status === "suspended" ? "destructive" : "default"
                        }
                        className="text-xs"
                      >
                        {ws.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleToggle(ws)}
                        className="gap-1 text-xs"
                      >
                        {ws.status === "suspended" ? (
                          <>
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />{" "}
                            Restore
                          </>
                        ) : (
                          <>
                            <Ban className="w-3.5 h-3.5 text-amber-600" />{" "}
                            Suspend
                          </>
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
                {workspaces.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-xs text-gray-400"
                    >
                      No workspaces found.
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
