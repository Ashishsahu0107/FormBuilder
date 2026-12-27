import { ArrowUp, ArrowDown, Plus, Trash2, Layers } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import type { FormSection } from "@/features/form-builder/types/schema";

interface MultiStepManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: FormSection[];
  isMultiStep: boolean;
  onToggleMultiStep: (enabled: boolean) => void;
  onAddSection: (title?: string) => void;
  onUpdateSection: (sectionId: string, updates: Partial<FormSection>) => void;
  onDeleteSection: (sectionId: string) => void;
  onReorderSections: (next: FormSection[]) => void;
}

export function MultiStepManagerModal({
  open,
  onOpenChange,
  sections,
  isMultiStep,
  onToggleMultiStep,
  onAddSection,
  onUpdateSection,
  onDeleteSection,
  onReorderSections,
}: MultiStepManagerModalProps) {
  const moveSection = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onReorderSections(next);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Layers className="w-4 h-4 text-blue-600" />
            Multi-Step Pages
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <label className="flex items-center justify-between p-3 rounded-lg border border-gray-200 bg-gray-50 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-gray-800">
                Enable Multi-Step Wizard
              </p>
              <p className="text-[11px] text-gray-500">
                Render each section as a separate page with progress bar
              </p>
            </div>
            <input
              type="checkbox"
              checked={isMultiStep}
              onChange={(e) => onToggleMultiStep(e.target.checked)}
              className="w-4 h-4"
            />
          </label>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {sections.map((sec, idx) => (
              <div
                key={sec.id}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-gray-200 bg-white"
              >
                <span className="text-xs font-bold text-gray-400 w-5">
                  {idx + 1}.
                </span>
                <Input
                  value={sec.title || ""}
                  onChange={(e) =>
                    onUpdateSection(sec.id, { title: e.target.value })
                  }
                  placeholder={`Page ${idx + 1} Title`}
                  className="h-8 text-xs flex-1"
                />
                <span className="text-[10px] text-gray-400 whitespace-nowrap">
                  {sec.fields.length} fields
                </span>
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                  className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === sections.length - 1}
                  onClick={() => moveSection(idx, 1)}
                  className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteSection(sec.id)}
                    className="p-1 text-gray-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => onAddSection(`Step ${sections.length + 1}`)}
            className="w-full gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Page
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
