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

export function AdminFormsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-forms", page, search, status],
    queryFn: () =>
      adminService.getForms({
        page,
        limit: 15,
        search: search.trim() || undefined,
        status: status !== "ALL" ? status : undefined,
      }),
  });

  const forms = data?.data.data || [];
  const pagination = data?.data.pagination;

  const handleToggleSuspend = async (f: any) => {
    await adminService.updateFormStatus(f.id, {
      isSuspended: !f.isSuspended,
    });
    toast.success(f.isSuspended ? "Form restored" : "Form suspended");
    refetch();
  };

  return (
    <AdminLayout title="Platform Forms">
      <div className="space-y-5">
        <div className="flex flex-wrap gap-3 bg-white p-4 rounded-xl border border-gray-200">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search platform forms..."
              className="pl-9 h-9 text-xs"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-md border border-gray-200 px-3 text-xs bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="REPORTED">Reported</option>
          </select>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
          {isLoading ? (
            <div className="p-4">
              <AdminTableSkeleton columns={5} rows={6} />
            </div>
          ) : (
            <>
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Form
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Owner
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Status
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Responses
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {forms.map((f: any) => (
                    <tr key={f.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3.5">
                        <div className="text-sm font-medium text-gray-900">
                          {f.title}
                        </div>
                        <div className="text-xs text-gray-400">/{f.slug}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-gray-600">
                        {f.createdBy?.name || "—"} ({f.createdBy?.email || "—"})
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex gap-1">
                          <Badge variant="outline" className="text-xs">
                            {f.status}
                          </Badge>
                          {f.isSuspended && (
                            <Badge variant="destructive" className="text-xs">
                              Suspended
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-gray-600">
                        {f.responseCount || 0}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleSuspend(f)}
                          className="gap-1 text-xs"
                        >
                          {f.isSuspended ? (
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
                </tbody>
              </table>

              {pagination && pagination.totalPages > 1 && (
                <div className="px-5 py-3 bg-gray-50 border-t flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-xs text-gray-500">
                    Page {page} of {pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
