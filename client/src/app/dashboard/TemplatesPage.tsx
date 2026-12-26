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
} from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { templatesService } from "@/features/templates/services/templates.service";
import { FormRenderer } from "@/features/form-builder/components/FormRenderer";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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

export function TemplatesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [category, setCategory] = useState("ALL");
  const [search, setSearch] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<any>(null);
  const [createOpen, setCreateOpen] = useState(false);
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
              Start from a curated template or create your own reusable templates.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setCreateOpen(true)}
              className="gap-1.5"
            >
              <Plus className="w-4 h-4" /> Create Template
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate("/template-editor")}
              className="gap-2"
            >
              <Layers className="w-4 h-4" /> A4 Print Editor
            </Button>
          </div>
        </div>

        {/* Category Pills & Search */}
        <div className="space-y-3 bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  category === cat
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                }`}
              >
                {cat === "ALL" ? "All Categories" : cat}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates..."
                className="pl-9 h-9 text-sm"
              />
            </div>
            <Button
              type="button"
              variant={favoritesOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setFavoritesOnly((f) => !f)}
              className="gap-1.5 self-start"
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-44 bg-white border border-gray-200 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : templates.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {templates.map((t: any) => {
              const isFav = (t.favorites || []).includes(user?.id);
              return (
                <div
                  key={t.id}
                  className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <Badge variant="outline" className="text-[10px]">
                        {t.category}
                      </Badge>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(t.id)}
                          className="p-1 text-gray-400 hover:text-rose-500"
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
                          className="p-1 text-gray-400 hover:text-blue-600"
                          title="Duplicate Template"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewTemplate(t)}
                          className="p-1 text-gray-400 hover:text-gray-800"
                          title="Preview Template"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <h3 className="font-bold text-base text-gray-900">
                      {t.title}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1.5 mb-5 line-clamp-2">
                      {t.description || "Ready-to-use form template."}
                    </p>
                  </div>

                  <Button
                    onClick={() => handleUseTemplate(t)}
                    variant="outline"
                    className="w-full gap-2"
                  >
                    Use Template <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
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

      {/* Preview Template Modal */}
      <Dialog
        open={!!previewTemplate}
        onOpenChange={(o) => !o && setPreviewTemplate(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-white">
          <DialogHeader>
            <DialogTitle>{previewTemplate?.title}</DialogTitle>
          </DialogHeader>
          {previewTemplate?.schema?.sections ? (
            <FormRenderer schema={previewTemplate.schema} mode="preview" />
          ) : (
            <p className="text-sm text-gray-500 py-6">
              This template uses custom layout data.
            </p>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Custom Template Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Create Custom Template</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCustomTemplate} className="space-y-4">
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Template title"
              required
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full h-9 rounded-md border border-gray-200 px-3 text-sm bg-white"
            >
              {CATEGORIES.filter((c) => c !== "ALL").map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={3}
              placeholder="Description..."
              className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm"
            />
            <Button type="submit" className="w-full">
              Create Template
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
