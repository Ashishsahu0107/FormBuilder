import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, ExternalLink, Inbox } from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { submissionsService } from "@/features/submissions/api/submissions.service";
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { EmptyState } from "@/shared/components/ui/empty-state";
import { Pagination } from "@/shared/components/ui/pagination";

export function ResponsesPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard-responses", page, search, status],
    queryFn: () =>
      submissionsService.getDashboardResponses({
        page,
        limit: 10,
        search: search.trim() || undefined,
        status: status !== "ALL" ? status : undefined,
      }),
  });

  const responses = data?.data.data || [];
  const pagination = data?.data.pagination;

  return (
    <DashboardLayout title="Responses">
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 border-b border-gray-100">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by reference number or form slug..."
              className="pl-9 h-9 text-sm"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-gray-200 px-3 text-xs font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="reviewed">Reviewed</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {isError ? (
          <div className="h-[calc(100vh-280px)] min-h-[340px] flex items-center justify-center p-8 text-center text-sm text-red-600">
            Failed to load responses.
          </div>
        ) : isLoading ? (
          <div className="h-[calc(100vh-280px)] min-h-[340px] p-6 space-y-3 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-12 bg-gray-100 rounded animate-pulse"
              />
            ))}
          </div>
        ) : responses.length > 0 ? (
          <>
            <div className="h-[calc(100vh-280px)] min-h-[340px] overflow-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Reference
                      </th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Form
                      </th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Status
                      </th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Submitted At
                      </th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                        Open Form Inbox
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {responses.map((item: any) => (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="px-5 py-4 text-sm font-mono font-medium text-gray-900">
                          {item.referenceNumber}
                        </td>
                        <td className="px-5 py-4">
                          <div className="text-sm font-medium text-gray-900">
                            {item.formTitle}
                          </div>
                          <div className="text-xs text-gray-400">
                            /{item.formSlug}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <Badge
                            variant="outline"
                            className="text-xs capitalize"
                          >
                            {item.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-xs text-gray-500">
                          {new Date(item.createdAt).toLocaleString()}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              navigate(`/forms/${item.formId}/submissions`)
                            }
                            className="gap-1.5 text-xs text-blue-600"
                          >
                            View <ExternalLink className="w-3.5 h-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            <Pagination
              page={page}
              totalPages={pagination?.totalPages ?? 1}
              total={pagination?.total ?? responses.length}
              limit={10}
              onPageChange={setPage}
            />
          </>
        ) : (
          <div className="h-[calc(100vh-280px)] min-h-[340px] flex items-center justify-center">
            <EmptyState
              title="No Responses Found"
              description="Submissions across your forms will appear here."
              icon={Inbox}
            />
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
