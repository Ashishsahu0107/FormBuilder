import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Plus,
  Search,
  Copy,
  Archive,
  Trash,
  Eye,
  Inbox,
  Share2,
  Edit3,
  CheckCircle,
  ArrowUpDown,
  Palette,
} from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { CreateFormDialog } from "@/features/dashboard/components/CreateFormDialog";
import { formsService } from "@/features/form-builder/services/forms.service";
import { workflowService } from "@/features/form-builder/services/workflow.service";
import { ShareDialog } from "@/features/form-builder/components/ShareDialog";
import { DeleteFormModal } from "@/features/form-builder/components/DeleteFormModal";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";

export function FormsManagementPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState(
    searchParams.get("status") || "ALL",
  );
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [sortBy, setSortBy] = useState("updatedAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [shareForm, setShareForm] = useState<any>(null);
  const [formToDelete, setFormToDelete] = useState<any>(null);

  useEffect(() => {
    const q = searchParams.get("search");
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [
      "forms-management",
      statusFilter,
      search,
      sortBy,
      sortOrder,
      page,
      user?.id,
    ],
    queryFn: () =>
      formsService.getAll({
        page,
        limit: 10,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        search: search.trim() || undefined,
        sortBy,
        sortOrder,
      }),
  });

  const forms = data?.data.data || [];
  const pagination = data?.data.pagination;

  const invalidateDashboard = () => {
    queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-recent-forms"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-activities"] });
  };

  const handleDuplicate = async (formId: string) => {
    try {
      await formsService.duplicate(formId);
      toast.success("Form duplicated");
      refetch();
      invalidateDashboard();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to duplicate form");
    }
  };

  const handleArchive = async (formId: string) => {
    try {
      await formsService.archive(formId);
      toast.success("Form archived");
      refetch();
      invalidateDashboard();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to archive form");
    }
  };

  const handleApprove = async (formId: string) => {
    try {
      await workflowService.approve(formId);
      toast.success("Form approved");
      refetch();
      invalidateDashboard();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to approve form");
    }
  };

  const handleDelete = async (formId: string) => {
    await formsService.delete(formId);
    toast.success("Form deleted");
    refetch();
    invalidateDashboard();
  };

  return (
    <DashboardLayout title="My Forms">
      <div className="space-y-5">
        {/* Header & Create */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Tabs
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
          >
            <TabsList>
              <TabsTrigger value="ALL">All Forms</TabsTrigger>
              <TabsTrigger value="DRAFT">Drafts</TabsTrigger>
              <TabsTrigger value="PUBLISHED">Published</TabsTrigger>
              {isAdmin && (
                <TabsTrigger value="UNDER_REVIEW">Pending Review</TabsTrigger>
              )}
              <TabsTrigger value="ARCHIVED">Archived</TabsTrigger>
            </TabsList>
          </Tabs>

          <Button
            onClick={() => setCreateOpen(true)}
            className="gap-2 bg-blue-600 hover:bg-blue-700 text-white self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" /> Create Form
          </Button>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-gray-200 shadow-xs">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                if (searchParams.has("search")) {
                  setSearchParams({});
                }
              }}
              placeholder="Search by title or slug..."
              className="pl-9 h-9 text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-9 rounded-md border border-gray-200 px-3 text-xs bg-white"
            >
              <option value="updatedAt">Sort: Last Updated</option>
              <option value="createdAt">Sort: Created Date</option>
              <option value="title">Sort: Title</option>
              <option value="views">Sort: Views</option>
            </select>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setSortOrder((o) => (o === "desc" ? "asc" : "desc"))
              }
              className="h-9 gap-1.5 text-xs"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              {sortOrder === "desc" ? "Desc" : "Asc"}
            </Button>
          </div>
        </div>

        {/* Forms Table */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          {isError ? (
            <div className="p-8 text-center text-sm text-red-600">
              Failed to load forms. Please try again.
            </div>
          ) : isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-gray-100 rounded animate-pulse"
                />
              ))}
            </div>
          ) : forms.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Form Name
                      </th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Status
                      </th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Responses
                      </th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Views
                      </th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Updated
                      </th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {forms.map((form: any) => (
                      <tr key={form.id} className="hover:bg-gray-50">
                        <td
                          className="px-5 py-4 cursor-pointer"
                          onClick={() => navigate(`/forms/${form.id}/builder`)}
                        >
                          <div className="text-sm font-semibold text-gray-900 hover:text-blue-600">
                            {form.title}
                          </div>
                          <div className="text-xs text-gray-400">
                            /{form.slug}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <Badge variant="outline" className="text-xs">
                            {form.status.replace(/_/g, " ")}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-sm text-gray-600">
                          {form.submissionCount ?? 0}
                        </td>
                        <td className="px-5 py-4 text-sm text-gray-600">
                          {form.views ?? 0}
                        </td>
                        <td className="px-5 py-4 text-xs text-gray-500">
                          {new Date(form.updatedAt).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {isAdmin && form.status === "UNDER_REVIEW" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleApprove(form.id)}
                                className="h-7 px-2 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1"
                              >
                                <CheckCircle className="w-3.5 h-3.5" /> Approve
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                navigate(`/forms/${form.id}/builder`)
                              }
                              title="Edit in Builder"
                            >
                              <Edit3 className="w-4 h-4 text-gray-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDuplicate(form.id)}
                              title="Duplicate"
                            >
                              <Copy className="w-4 h-4 text-gray-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                navigate(`/forms/${form.id}/design`)
                              }
                              title="Design Theme"
                            >
                              <Palette className="w-4 h-4 text-purple-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setShareForm(form)}
                              title="Publish & Share"
                            >
                              <Share2 className="w-4 h-4 text-emerald-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                navigate(`/forms/${form.id}/submissions`)
                              }
                              title="Responses"
                            >
                              <Inbox className="w-4 h-4 text-gray-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                navigate(`/forms/${form.id}/preview`)
                              }
                              title="Preview"
                            >
                              <Eye className="w-4 h-4 text-gray-600" />
                            </Button>
                            {form.status !== "ARCHIVED" && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleArchive(form.id)}
                                title="Archive"
                              >
                                <Archive className="w-4 h-4 text-amber-600" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setFormToDelete(form)}
                              title="Delete"
                            >
                              <Trash className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pagination && pagination.totalPages > 1 && (
                <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-xs text-gray-500">
                    Page {page} of {pagination.totalPages} ({pagination.total}{" "}
                    total)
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
          ) : (
            <EmptyState
              title="No Forms Found"
              description={
                search
                  ? `No forms matching "${search}".`
                  : "Create your first form to get started."
              }
              actionLabel={!search ? "Create Form" : undefined}
              onAction={() => setCreateOpen(true)}
            />
          )}
        </div>
      </div>

      <CreateFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      {shareForm && (
        <ShareDialog
          formId={shareForm.id}
          formSlug={shareForm.slug}
          formStatus={shareForm.status}
          initialSettings={shareForm}
          isOpen={true}
          onClose={() => setShareForm(null)}
          onUpdated={() => {
            refetch();
            invalidateDashboard();
          }}
        />
      )}
      <DeleteFormModal
        form={formToDelete}
        isOpen={!!formToDelete}
        onClose={() => setFormToDelete(null)}
        onConfirm={handleDelete}
      />
    </DashboardLayout>
  );
}
