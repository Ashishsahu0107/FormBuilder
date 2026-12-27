import { useState, useEffect, useRef } from "react";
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
  Palette,
  MoreVertical,
} from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { CreateFormDialog } from "@/features/dashboard/components/CreateFormDialog";
import { formsService } from "@/features/forms/api/forms.service";
import { workflowService } from "@/features/forms/api/workflow.service";
import { ShareDialog } from "@/features/form-builder/components/ShareDialog";
import { DeleteFormModal } from "@/features/form-builder/components/DeleteFormModal";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { EmptyState } from "@/shared/components/ui/empty-state";
import { Pagination } from "@/shared/components/ui/pagination";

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
  const sortOrder = "desc" as const;
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [shareForm, setShareForm] = useState<any>(null);
  const [formToDelete, setFormToDelete] = useState<any>(null);
  const [openMenu, setOpenMenu] = useState<{
    form: any;
    top: number;
    right: number;
    openUp: boolean;
  } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-action-menu-trigger]")) return;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    const handleScrollOrResize = () => setOpenMenu(null);

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [openMenu]);

  const handleToggleMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    form: any,
  ) => {
    if (openMenu?.form.id === form.id) {
      setOpenMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const openUp = window.innerHeight - rect.bottom < 300;
    setOpenMenu({
      form,
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(12, window.innerWidth - rect.right),
      openUp,
    });
  };

  useEffect(() => {
    const q = searchParams.get("search");
    if (q !== null) {
      Promise.resolve().then(() => setSearch(q));
    }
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
            <TabsList className="bg-gray-100 p-1 rounded-xl">
              <TabsTrigger value="ALL" variant="primary">
                All Forms
              </TabsTrigger>
              <TabsTrigger value="DRAFT" variant="primary">
                Drafts
              </TabsTrigger>
              <TabsTrigger value="PUBLISHED" variant="primary">
                Published
              </TabsTrigger>
              {isAdmin && (
                <TabsTrigger value="UNDER_REVIEW" variant="primary">
                  Pending Review
                </TabsTrigger>
              )}
              <TabsTrigger value="ARCHIVED" variant="primary">
                Archived
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Button
            onClick={() => setCreateOpen(true)}
            className="gap-2 bg-blue-600 hover:bg-blue-700 text-white self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" /> Create Form
          </Button>
        </div>

        {/* Unified Parent Card: Search, Sort & Fixed-Height Table */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden flex flex-col">
          {/* Search & Sort Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 border-b border-gray-100">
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

            <div className="flex items-center">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-9 rounded-lg border border-gray-200 px-3 text-xs font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="updatedAt">Sort: Last Updated</option>
                <option value="createdAt">Sort: Created Date</option>
                <option value="title">Sort: Title</option>
                <option value="views">Sort: Views</option>
              </select>
            </div>
          </div>

          {isError ? (
            <div className="h-[calc(100vh-340px)] min-h-[340px] flex items-center justify-center p-8 text-center text-sm text-red-600">
              Failed to load forms. Please try again.
            </div>
          ) : isLoading ? (
            <div className="h-[calc(100vh-340px)] min-h-[340px] p-6 space-y-3 overflow-hidden">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-gray-100 rounded animate-pulse"
                />
              ))}
            </div>
          ) : forms.length > 0 ? (
            <>
              <div className="h-[calc(100vh-340px)] min-h-[340px] overflow-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0 z-10">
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
                          <div className="flex items-center justify-end">
                            <Button
                              variant="ghost"
                              size="icon"
                              data-action-menu-trigger
                              onClick={(e) => handleToggleMenu(e, form)}
                              aria-label="Form actions"
                              aria-expanded={openMenu?.form.id === form.id}
                              className={
                                openMenu?.form.id === form.id
                                  ? "bg-gray-100 text-gray-900"
                                  : "text-gray-500 hover:text-gray-900"
                              }
                            >
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {openMenu && (
                <div
                  ref={menuRef}
                  role="menu"
                  style={{
                    top: openMenu.top,
                    right: openMenu.right,
                    transform: openMenu.openUp
                      ? "translateY(-100%)"
                      : undefined,
                  }}
                  className="fixed z-50 w-48 bg-white rounded-xl border border-gray-200 shadow-lg py-1.5 text-sm"
                >
                  {isAdmin && openMenu.form.status === "UNDER_REVIEW" && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        const id = openMenu.form.id;
                        setOpenMenu(null);
                        handleApprove(id);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5"
                    >
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      Approve
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const id = openMenu.form.id;
                      setOpenMenu(null);
                      navigate(`/forms/${id}/builder`);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
                  >
                    <Edit3 className="w-4 h-4 text-gray-500" />
                    Edit in Builder
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const id = openMenu.form.id;
                      setOpenMenu(null);
                      navigate(`/forms/${id}/design`);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
                  >
                    <Palette className="w-4 h-4 text-purple-600" />
                    Design Theme
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const targetForm = openMenu.form;
                      setOpenMenu(null);
                      setShareForm(targetForm);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
                  >
                    <Share2 className="w-4 h-4 text-emerald-600" />
                    Publish &amp; Share
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const id = openMenu.form.id;
                      setOpenMenu(null);
                      navigate(`/forms/${id}/submissions`);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
                  >
                    <Inbox className="w-4 h-4 text-gray-500" />
                    Responses
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const id = openMenu.form.id;
                      setOpenMenu(null);
                      navigate(`/forms/${id}/preview`);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
                  >
                    <Eye className="w-4 h-4 text-gray-500" />
                    Preview
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const id = openMenu.form.id;
                      setOpenMenu(null);
                      handleDuplicate(id);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
                  >
                    <Copy className="w-4 h-4 text-gray-500" />
                    Duplicate
                  </button>
                  <div className="my-1 border-t border-gray-100" />
                  {openMenu.form.status !== "ARCHIVED" && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        const id = openMenu.form.id;
                        setOpenMenu(null);
                        handleArchive(id);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-amber-700 hover:bg-amber-50 flex items-center gap-2.5"
                    >
                      <Archive className="w-4 h-4 text-amber-600" />
                      Archive
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const targetForm = openMenu.form;
                      setOpenMenu(null);
                      setFormToDelete(targetForm);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2.5"
                  >
                    <Trash className="w-4 h-4 text-red-500" />
                    Delete
                  </button>
                </div>
              )}

              <Pagination
                page={page}
                totalPages={pagination?.totalPages ?? 1}
                total={pagination?.total ?? forms.length}
                limit={10}
                onPageChange={setPage}
              />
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
