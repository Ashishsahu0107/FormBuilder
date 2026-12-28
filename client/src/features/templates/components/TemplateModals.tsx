import type { FormEvent } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { FormRenderer } from "@/features/form-builder/components/FormRenderer";

interface TemplateModalsProps {
  categories: readonly string[];
  previewTemplate: any;
  onClosePreview: () => void;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
  newTitle: string;
  onNewTitleChange: (v: string) => void;
  newCategory: string;
  onNewCategoryChange: (v: string) => void;
  newDesc: string;
  onNewDescChange: (v: string) => void;
  onCreateSubmit: (e: FormEvent) => void;
  editTemplate: any;
  onCloseEdit: () => void;
  editTitle: string;
  onEditTitleChange: (v: string) => void;
  editCategory: string;
  onEditCategoryChange: (v: string) => void;
  editDesc: string;
  onEditDescChange: (v: string) => void;
  editIsPublic: boolean;
  onEditIsPublicChange: (v: boolean) => void;
  onEditSubmit: (e: FormEvent) => void;
}

export function TemplateModals({
  categories,
  previewTemplate,
  onClosePreview,
  createOpen,
  onCreateOpenChange,
  newTitle,
  onNewTitleChange,
  newCategory,
  onNewCategoryChange,
  newDesc,
  onNewDescChange,
  onCreateSubmit,
  editTemplate,
  onCloseEdit,
  editTitle,
  onEditTitleChange,
  editCategory,
  onEditCategoryChange,
  editDesc,
  onEditDescChange,
  editIsPublic,
  onEditIsPublicChange,
  onEditSubmit,
}: TemplateModalsProps) {
  return (
    <>
      <Dialog
        open={!!previewTemplate}
        onOpenChange={(o) => !o && onClosePreview()}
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

      <Dialog open={createOpen} onOpenChange={onCreateOpenChange}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Create Custom Template</DialogTitle>
          </DialogHeader>
          <form onSubmit={onCreateSubmit} className="space-y-4">
            <Input
              value={newTitle}
              onChange={(e) => onNewTitleChange(e.target.value)}
              placeholder="Template title"
              required
            />
            <select
              value={newCategory}
              onChange={(e) => onNewCategoryChange(e.target.value)}
              className="w-full h-9 rounded-md border border-gray-200 px-3 text-sm bg-white"
            >
              {categories
                .filter((c) => c !== "ALL")
                .map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
            </select>
            <textarea
              value={newDesc}
              onChange={(e) => onNewDescChange(e.target.value)}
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

      <Dialog open={!!editTemplate} onOpenChange={(o) => !o && onCloseEdit()}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Edit Template</DialogTitle>
          </DialogHeader>
          <form onSubmit={onEditSubmit} className="space-y-4">
            <Input
              value={editTitle}
              onChange={(e) => onEditTitleChange(e.target.value)}
              placeholder="Template title"
              required
            />
            <select
              value={editCategory}
              onChange={(e) => onEditCategoryChange(e.target.value)}
              className="w-full h-9 rounded-md border border-gray-200 px-3 text-sm bg-white"
            >
              {categories
                .filter((c) => c !== "ALL")
                .map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
            </select>
            <textarea
              value={editDesc}
              onChange={(e) => onEditDescChange(e.target.value)}
              rows={3}
              placeholder="Description..."
              className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editIsPublic}
                onChange={(e) => onEditIsPublicChange(e.target.checked)}
                className="rounded border-gray-300 text-blue-600"
              />
              Make template public to all workspace members
            </label>
            <Button type="submit" className="w-full">
              Save Changes
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
