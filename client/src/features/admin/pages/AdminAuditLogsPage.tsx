import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { AdminTableSkeleton } from "@/features/admin/components/AdminSkeleton";
import { adminService } from "@/features/admin/api/admin.service";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

export function AdminAuditLogsPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-audit-logs", page],
    queryFn: () => adminService.getAuditLogs({ page, limit: 20 }),
  });

  const logs = data?.data.data || [];
  const pagination = data?.data.pagination;

  return (
    <AdminLayout title="Security Audit Logs">
      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {isLoading ? (
          <div className="p-4">
            <AdminTableSkeleton columns={4} rows={6} />
          </div>
        ) : (
          <>
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Timestamp
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Action
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Resource
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Actor ID
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    IP
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {logs.map((l: any) => (
                  <tr key={l._id} className="hover:bg-gray-50 text-xs">
                    <td className="px-5 py-3 text-gray-500 whitespace-nowrap">
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant="outline" className="text-[10px]">
                        {l.action}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-gray-700">
                      {l.resource} {l.resourceId ? `(${l.resourceId})` : ""}
                    </td>
                    <td className="px-5 py-3 font-mono text-gray-500">
                      {l.userId || "system"}
                    </td>
                    <td className="px-5 py-3 font-mono text-gray-400">
                      {l.ipAddress || "—"}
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
    </AdminLayout>
  );
}
