import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Layers,
  ArrowRight,
  Search,
  Heart,
  Copy,
  Eye,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { templatesService } from "@/features/templates/api/templates.service";
import { TemplateModals } from "../components/TemplateModals";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useUiConfig } from "@/shared/hooks/useUiConfig";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { EmptyState } from "@/shared/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

const CATEGORIES = [
  "ALL",
  "Business",
  "Education",
  "HR",
  "Events",
  "Marketing",
  "Healthcare",
  "Personal",
];

const CATEGORY_STYLES: Record<
  string,
  { accent: string; badge: string }
> = {
  Business: {
    accent: "from-blue-500 to-indigo-600",
    badge: "bg-blue-50 text-blue-700 border-blue-100",
  },
  Education: {
    accent: "from-indigo-500 to-violet-600",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-100",
  },
  HR: {
    accent: "from-purple-500 to-pink-600",
    badge: "bg-purple-50 text-purple-700 border-purple-100",
  },
  Events: {
    accent: "from-amber-500 to-orange-600",
    badge: "bg-amber-50 text-amber-700 border-amber-100",
  },
  Marketing: {
    accent: "from-rose-500 to-pink-600",
    badge: "bg-rose-50 text-rose-700 border-rose-100",
  },
  Healthcare: {
    accent: "from-emerald-500 to-teal-600",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-100",
  },
  Personal: {
    accent: "from-sky-500 to-blue-600",
    badge: "bg-sky-50 text-sky-700 border-sky-100",
  },
};

export function TemplatesPage() {
  const { user } = useAuth();
  const { hasPermission } = useUiConfig();
  const canManageAllTemplates = hasPermission("templates:manage");
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [category, setCategory] = useState("ALL");
  const [search, setSearch] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<any>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTemplate, setEditTemplate] = useState<any>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("Business");
  const [editDesc, setEditDesc] = useState("");
  const [editIsPublic, setEditIsPublic] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("Business");
  const [newDesc, setNewDesc] = useState("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["templates-page", category, search, favoritesOnly],
    queryFn: () =>
      templatesService.getAll({
        category: category !== "ALL" ? category : undefined,
        search: search.trim() || undefined,
        favorite: favoritesOnly || undefined,
      }),
  });

  const templates = data?.data.data || [];

  const handleUseTemplate = async (template: any) => {
    try {
      const res = await templatesService.useTemplate(template.id);
      toast.success("Form created from template");
      navigate(`/forms/${res.data.data.id}/builder`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to use template");
    }
  };

  const handleToggleFavorite = async (templateId: string) => {
    await templatesService.toggleFavorite(templateId);
    refetch();
  };

  const handleDuplicate = async (templateId: string) => {
    await templatesService.duplicate(templateId);
    toast.success("Template duplicated");
    refetch();
  };

  const openEditModal = (template: any) => {
    setEditTemplate(template);
    setEditTitle(template.title || "");
    setEditCategory(template.category || "Business");
    setEditDesc(template.description || "");
    setEditIsPublic(Boolean(template.isPublic));
  };

  const handleUpdateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTemplate || !editTitle.trim()) return;
    try {
      await templatesService.update(editTemplate.id, {
        title: editTitle.trim(),
        category: editCategory,
        description: editDesc.trim(),
        isPublic: editIsPublic,
      });
      setEditTemplate(null);
      toast.success("Template updated");
      queryClient.invalidateQueries({ queryKey: ["templates-page"] });
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update template");
    }
  };

  const handleDeleteTemplate = async (template: any) => {
    if (!window.confirm(`Delete template "${template.title}"?`)) return;
    try {
      await templatesService.delete(template.id);
      toast.success("Template deleted");
      queryClient.invalidateQueries({ queryKey: ["templates-page"] });
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to delete template");
    }
  };

  const handleCreateCustomTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await templatesService.create({
      title: newTitle.trim(),
      category: newCategory,
      description: newDesc.trim() || undefined,
      isCustom: true,
      isPublic: false,
      schema: {
        id: `tpl_${Date.now()}`,
        version: 1,
        title: newTitle.trim(),
        description: newDesc.trim(),
        settings: { submitButtonText: "Submit" },
        sections: [
          {
            id: "sec_1",
            title: "Information",
            columns: 1,
            fields: [
              {
                id: "f_name",
                type: "text",
                name: "full_name",
                label: "Full Name",
                required: true,
              },
              {
                id: "f_email",
                type: "email",
                name: "email",
                label: "Email Address",
                required: true,
              },
            ],
          },
        ],
        logic: [],
      },
    });
    setCreateOpen(false);
    setNewTitle("");
    setNewDesc("");
    toast.success("Custom template created");
    queryClient.invalidateQueries({ queryKey: ["templates-page"] });
  };

  return (
    <DashboardLayout title="Templates">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              Template Gallery
            </h2>
            <p className="text-sm text-gray-500">
              Start from a curated template or create your own reusable
              templates.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Button
              onClick={() => setCreateOpen(true)}
              className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
            >
              <Plus className="w-4 h-4" /> Create Template
            </Button>
          </div>
        </div>

        {/* Category Pills & Search */}
        <div className="space-y-3 bg-white p-4 rounded-xl border border-gray-200/90 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  category === cat
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200/70 hover:text-gray-900"
                }`}
              >
                {cat === "ALL" ? "All Categories" : cat}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-gray-100">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates by name or description..."
                className="pl-9 h-9 text-sm rounded-lg"
              />
            </div>
            <Button
              type="button"
              variant={favoritesOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setFavoritesOnly((f) => !f)}
              className={`h-9 gap-1.5 self-start sm:self-auto rounded-lg ${
                favoritesOnly
                  ? "bg-rose-600 hover:bg-rose-700 text-white border-rose-600"
                  : ""
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${favoritesOnly ? "fill-white" : ""}`}
              />
              Favorites
            </Button>
          </div>
        </div>

        {isError ? (
          <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
            Failed to load templates.
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-52 bg-white border border-gray-200 rounded-2xl animate-pulse"
              />
            ))}
          </div>
        ) : templates.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {templates.map((t: any) => {
              const isFav = (t.favorites || []).includes(user?.id);
              const catStyle = CATEGORY_STYLES[t.category] || {
                accent: "from-slate-600 to-slate-800",
                badge: "bg-gray-100 text-gray-700 border-gray-200",
              };
              const sections = Array.isArray(t.schema?.sections)
                ? t.schema.sections
                : [];
              const fieldCount = sections.reduce(
                (acc: number, s: any) =>
                  acc + (Array.isArray(s.fields) ? s.fields.length : 0),
                0,
              );

              return (
                <div
                  key={t.id}
                  className="group bg-white border border-gray-200/90 rounded-2xl shadow-xs hover:shadow-md hover:border-blue-200 hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div
                      className={`h-1 bg-gradient-to-r ${catStyle.accent}`}
                    />
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${catStyle.badge}`}
                        >
                          {t.category || "Custom"}
                        </Badge>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(t.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:bg-rose-50 hover:text-rose-500 transition-colors"
                            title="Favorite"
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                isFav ? "fill-rose-500 text-rose-500" : ""
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(t.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                            title="Duplicate Template"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewTemplate(t)}
                            className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-800 transition-colors"
                            title="Preview Template"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {(t.createdBy === user?.id ||
                            canManageAllTemplates) && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(t)}
                                className="p-1.5 rounded-lg text-gray-400 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                                title="Edit Template"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTemplate(t)}
                                className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                                title="Delete Template"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <h3 className="font-semibold text-base text-gray-900 group-hover:text-blue-700 transition-colors truncate">
                        {t.title}
                      </h3>
                      <p className="text-xs text-gray-500 mt-1.5 line-clamp-2 min-h-[32px] leading-relaxed">
                        {t.description || "Ready-to-use form template."}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 mt-3.5">
                        {sections.length > 0 ? (
                          <>
                            <span className="text-[11px] font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">
                              {sections.length}{" "}
                              {sections.length === 1 ? "Step" : "Steps"}
                            </span>
                            <span className="text-[11px] font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">
                              {fieldCount}{" "}
                              {fieldCount === 1 ? "Field" : "Fields"}
                            </span>
                          </>
                        ) : (
                          <span className="text-[11px] font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">
                            A4 Print Layout
                          </span>
                        )}
                        {t.isCustom && (
                          <span className="text-[11px] font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                            Custom
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-1">
                    <Button
                      onClick={() => handleUseTemplate(t)}
                      variant="outline"
                      className="w-full justify-between rounded-xl bg-gray-50/70 border-gray-200 text-gray-800 text-xs font-semibold group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-all"
                    >
                      <span>Use Template</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200">
            <EmptyState
              title="No Templates Found"
              description="Try another category or create a custom template."
              icon={Layers}
            />
          </div>
        )}
      </div>

      <TemplateModals
        categories={CATEGORIES}
        previewTemplate={previewTemplate}
        onClosePreview={() => setPreviewTemplate(null)}
        createOpen={createOpen}
        onCreateOpenChange={setCreateOpen}
        newTitle={newTitle}
        onNewTitleChange={setNewTitle}
        newCategory={newCategory}
        onNewCategoryChange={setNewCategory}
        newDesc={newDesc}
        onNewDescChange={setNewDesc}
        onCreateSubmit={handleCreateCustomTemplate}
        editTemplate={editTemplate}
        onCloseEdit={() => setEditTemplate(null)}
        editTitle={editTitle}
        onEditTitleChange={setEditTitle}
        editCategory={editCategory}
        onEditCategoryChange={setEditCategory}
        editDesc={editDesc}
        onEditDescChange={setEditDesc}
        editIsPublic={editIsPublic}
        onEditIsPublicChange={setEditIsPublic}
        onEditSubmit={handleUpdateTemplate}
      />
    </DashboardLayout>
  );
}
