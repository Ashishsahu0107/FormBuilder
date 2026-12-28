import { useState } from "react";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Eye,
  Save,
  Send,
  CheckCircle,
  Upload,
  Power,
  PowerOff,
  Loader2,
  Check,
  AlertTriangle,
  Settings,
  Palette,
  GitBranch,
  Layers,
  Zap,
  Printer,
  ChevronDown,
  FileDown,
  BookmarkPlus,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { useUiConfig } from "@/shared/hooks/useUiConfig";
import type { FormStatus } from "@/features/form-builder/types/schema";
import type { SaveStatus } from "../../hooks/useFormBuilder";

interface BuilderHeaderProps {
  title: string;
  status: FormStatus;
  isDirty: boolean;
  isSaving: boolean;
  saveStatus: SaveStatus;
  lastSavedAt: Date | null;
  canUndo: boolean;
  canRedo: boolean;
  isWorkflowLoading?: boolean;
  userRole?: string;
  onTitleChange: (title: string) => void;
  onBack: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onPreview: () => void;
  onDesign?: () => void;
  onOpenPrintDesigner?: (query?: string) => void;
  onExportBlankPdf?: () => void;
  onOpenLogic?: () => void;
  onOpenPages?: () => void;
  onOpenAutomations?: () => void;
  onSaveAsTemplate?: () => void;
  onSave: () => void;
  onOpenSettings: () => void;
  onWorkflowAction?: (
    action: "submit" | "approve" | "publish" | "activate" | "deactivate",
  ) => void;
}


export function BuilderHeader({
  title,
  status,
  isDirty,
  isSaving,
  saveStatus,
  lastSavedAt,
  canUndo,
  canRedo,
  isWorkflowLoading,
  onTitleChange,
  onBack,
  onUndo,
  onRedo,
  onPreview,
  onDesign,
  onOpenPrintDesigner,
  onExportBlankPdf,
  onOpenLogic,
  onOpenPages,
  onOpenAutomations,
  onSaveAsTemplate,
  onSave,
  onOpenSettings,
  onWorkflowAction,
}: BuilderHeaderProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const { getFormStatusMeta, can } = useUiConfig();

  const statusMeta = getFormStatusMeta(status);
  const allowedTransitions = statusMeta.allowedTransitions || [];
  const canApprove =
    allowedTransitions.includes("approve") || can("canApproveForm");

  return (
    <header className="h-14 bg-white border-b border-gray-200 px-4 flex items-center justify-between gap-4 shrink-0 z-20">
      {/* Left: Back, Title, Status, Save State */}
      <div className="flex items-center gap-3 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={onBack}
          title="Back to Dashboard"
          className="shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </Button>

        <div className="flex items-center gap-2.5 min-w-0">
          {editingTitle ? (
            <input
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              onBlur={() => setEditingTitle(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setEditingTitle(false);
              }}
              autoFocus
              className="text-base font-semibold text-gray-900 border border-blue-400 rounded px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              className="text-base font-semibold text-gray-900 hover:bg-gray-100 rounded px-2 py-0.5 truncate max-w-[240px] text-left"
              title="Click to rename form"
            >
              {title || "Untitled Form"}
            </button>
          )}

          <Badge
            variant="outline"
            className={`text-xs font-medium shrink-0 ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </Badge>

          <span className="hidden md:inline-flex items-center gap-1 text-xs shrink-0">
            {saveStatus === "saving" ? (
              <span className="inline-flex items-center gap-1 text-gray-500">
                <Loader2 className="w-3 h-3 animate-spin" /> Saving...
              </span>
            ) : saveStatus === "error" ? (
              <button
                type="button"
                onClick={onSave}
                className="inline-flex items-center gap-1 text-red-600 hover:underline font-medium"
                title="Click to retry saving"
              >
                <AlertTriangle className="w-3 h-3" /> Save Failed (Retry)
              </button>
            ) : isDirty ? (
              <span className="text-amber-600">Unsaved changes</span>
            ) : lastSavedAt || saveStatus === "saved" ? (
              <span className="inline-flex items-center gap-1 text-emerald-600">
                <Check className="w-3 h-3" /> Saved
              </span>
            ) : null}
          </span>
        </div>
      </div>

      {/* Right: Undo/Redo, Settings, Preview, Save, Workflow */}
      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="w-4 h-4" />
        </Button>

        <div className="h-5 w-px bg-gray-200 mx-1" />

        {onOpenLogic && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenLogic}
            className="gap-1 text-gray-700"
            title="Conditional Logic"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Logic</span>
          </Button>
        )}

        {onOpenPages && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenPages}
            className="gap-1 text-gray-700"
            title="Multi-step Pages"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Pages</span>
          </Button>
        )}

        {onOpenAutomations && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenAutomations}
            className="gap-1 text-gray-700"
            title="Webhooks, Email & Access"
          >
            <Zap className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Automations</span>
          </Button>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={onOpenSettings}
          className="gap-1.5 text-gray-700"
        >
          <Settings className="w-4 h-4" />
          <span className="hidden sm:inline">Settings</span>
        </Button>

        {onDesign && (
          <Button
            variant="outline"
            size="sm"
            onClick={onDesign}
            className="gap-1.5 text-purple-700 border-purple-200 hover:bg-purple-50"
          >
            <Palette className="w-4 h-4" />
            <span className="hidden sm:inline">Design</span>
          </Button>
        )}

        {onOpenPrintDesigner && (
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPrintMenuOpen((o) => !o)}
              className="gap-1.5"
              title="Print & Export"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden md:inline">Print & Export</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </Button>
            {printMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setPrintMenuOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-56 bg-white border border-gray-200 rounded-xl shadow-lg py-1.5 z-40 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setPrintMenuOpen(false);
                      onPreview();
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2 text-gray-700"
                  >
                    <Eye className="w-3.5 h-3.5 text-gray-400" />
                    Online Form Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintMenuOpen(false);
                      onOpenPrintDesigner("?mode=blank");
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2 text-gray-700"
                  >
                    <Printer className="w-3.5 h-3.5 text-gray-400" />
                    Blank Printable Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintMenuOpen(false);
                      onOpenPrintDesigner("?mode=filled");
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2 text-gray-700"
                  >
                    <Printer className="w-3.5 h-3.5 text-blue-500" />
                    Filled Printable Preview
                  </button>
                  <div className="my-1 border-t border-gray-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setPrintMenuOpen(false);
                      onOpenPrintDesigner("");
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2 font-medium text-blue-700"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    Print Layout Designer & Setup
                  </button>
                  {onExportBlankPdf && (
                    <button
                      type="button"
                      onClick={() => {
                        setPrintMenuOpen(false);
                        onExportBlankPdf();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-2 text-gray-700"
                    >
                      <FileDown className="w-3.5 h-3.5 text-emerald-600" />
                      Download Blank PDF
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {onSaveAsTemplate && (
          <Button
            variant="outline"
            size="sm"
            onClick={onSaveAsTemplate}
            className="gap-1.5"
            title="Save form as reusable template"
          >
            <BookmarkPlus className="w-4 h-4 text-blue-600" />
            <span className="hidden xl:inline">Save Template</span>
          </Button>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={onPreview}
          className="gap-1.5"
        >
          <Eye className="w-4 h-4" />
          <span className="hidden sm:inline">Preview</span>
        </Button>

        <Button
          variant={isDirty ? "default" : "outline"}
          size="sm"
          onClick={onSave}
          disabled={isSaving}
          className="gap-1.5"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span className="hidden sm:inline">Save</span>
        </Button>

        {onWorkflowAction && status === "DRAFT" && (
          <Button
            size="sm"
            onClick={() => onWorkflowAction("submit")}
            disabled={isWorkflowLoading}
            className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Submit for Review</span>
          </Button>
        )}

        {onWorkflowAction && status === "UNDER_REVIEW" && canApprove && (
          <Button
            size="sm"
            onClick={() => onWorkflowAction("approve")}
            disabled={isWorkflowLoading}
            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <CheckCircle className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Approve</span>
          </Button>
        )}

        {onWorkflowAction && status === "APPROVED" && (
          <Button
            size="sm"
            onClick={() => onWorkflowAction("publish")}
            disabled={isWorkflowLoading}
            className="gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Publish</span>
          </Button>
        )}

        {onWorkflowAction &&
          (status === "PUBLISHED" || status === "DEACTIVATED") && (
            <Button
              size="sm"
              onClick={() => onWorkflowAction("activate")}
              disabled={isWorkflowLoading}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Power className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Activate</span>
            </Button>
          )}

        {onWorkflowAction && status === "ACTIVE" && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onWorkflowAction("deactivate")}
            disabled={isWorkflowLoading}
            className="gap-1.5 text-orange-600 border-orange-200 hover:bg-orange-50"
          >
            <PowerOff className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Deactivate</span>
          </Button>
        )}
      </div>
    </header>
  );
}
