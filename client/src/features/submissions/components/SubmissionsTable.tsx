import { Eye, Trash2, Star, MailOpen, Mail, Archive } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { EmptyState } from "@/shared/components/ui/empty-state";
import { Pagination } from "@/shared/components/ui/pagination";

interface SubmissionsTableProps {
  formId: string;
  submissions: any[];
  selectedIds: string[];
  page: number;
  pagination: any;
  onToggleSelectAll: () => void;
  onToggleSelect: (subId: string) => void;
  onQuickUpdate: (subId: string, payload: Record<string, unknown>) => void;
  onDeleteOne: (subId: string) => void;
  onNavigateDetail: (path: string) => void;
  onPageChange: (page: number) => void;
}

export function SubmissionsTable({
  formId,
  submissions,
  selectedIds,
  page,
  pagination,
  onToggleSelectAll,
  onToggleSelect,
  onQuickUpdate,
  onDeleteOne,
  onNavigateDetail,
  onPageChange,
}: SubmissionsTableProps) {
  return (
    <>
      <div className="h-[calc(100vh-360px)] min-h-[340px] overflow-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50 sticky top-0 z-10">
            <tr>
              <th className="px-4 py-3 text-left">
                <input
                  type="checkbox"
                  checked={
                    submissions.length > 0 &&
                    selectedIds.length === submissions.length
                  }
                  onChange={onToggleSelectAll}
                />
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Reference
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Submitted
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Status
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {submissions.map((sub: any) => (
              <tr
                key={sub._id}
                className={`hover:bg-gray-50 ${
                  !sub.isRead ? "bg-blue-50/20 font-semibold" : ""
                }`}
              >
                <td className="px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(sub._id)}
                    onChange={() => onToggleSelect(sub._id)}
                  />
                </td>
                <td
                  className="px-4 py-3.5 whitespace-nowrap text-sm text-gray-900 cursor-pointer hover:text-blue-600"
                  onClick={() =>
                    onNavigateDetail(`/forms/${formId}/submissions/${sub._id}`)
                  }
                >
                  <div className="flex items-center gap-2">
                    {!sub.isRead && (
                      <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                    )}
                    <span className="font-mono">{sub.referenceNumber}</span>
                  </div>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-xs text-gray-500">
                  {new Date(sub.createdAt).toLocaleString()}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <Badge variant="outline" className="text-xs capitalize">
                    {sub.status}
                  </Badge>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        onQuickUpdate(sub._id, {
                          isStarred: !sub.isStarred,
                        })
                      }
                      title={sub.isStarred ? "Unstar" : "Star"}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          sub.isStarred
                            ? "fill-amber-400 text-amber-400"
                            : "text-gray-400"
                        }`}
                      />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        onQuickUpdate(sub._id, {
                          isRead: !sub.isRead,
                        })
                      }
                      title={sub.isRead ? "Mark Unread" : "Mark Read"}
                    >
                      {sub.isRead ? (
                        <MailOpen className="w-4 h-4 text-gray-400" />
                      ) : (
                        <Mail className="w-4 h-4 text-blue-600" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        onNavigateDetail(
                          `/forms/${formId}/submissions/${sub._id}`,
                        )
                      }
                      title="View Details"
                    >
                      <Eye className="w-4 h-4 text-gray-600" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        onQuickUpdate(sub._id, {
                          isArchived: !sub.isArchived,
                        })
                      }
                      title={sub.isArchived ? "Unarchive" : "Archive"}
                    >
                      <Archive className="w-4 h-4 text-amber-600" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onDeleteOne(sub._id)}
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}

            {submissions.length === 0 && (
              <tr>
                <td colSpan={5} className="p-0">
                  <EmptyState
                    title="No Responses Found"
                    description="No submissions match your current filters."
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        totalPages={pagination?.totalPages ?? 1}
        total={pagination?.total ?? submissions.length}
        limit={10}
        onPageChange={onPageChange}
      />
    </>
  );
}
