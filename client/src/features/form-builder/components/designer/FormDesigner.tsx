import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Monitor,
  Tablet,
  Smartphone,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Loader2,
  Check,
  AlertTriangle,
  Download,
  Upload,
  Palette,
  X,
} from "lucide-react";
import { useFormDesigner } from "../../hooks/useFormDesigner";
import { ThemeCustomizerPanel } from "./ThemeCustomizerPanel";
import { FormRenderer } from "../FormRenderer";
import {
  buildBackgroundStyle,
  getFormWidthClass,
} from "../../utils/theme-tokens";
import { Button } from "@/shared/components/ui/button";
import type { FormSchema } from "@/features/form-builder/types/schema";
import type { FormThemeConfig } from "../../types/theme";
import type { SavedThemeRecord } from "@/features/form-builder/api/themes.service";

interface FormDesignerProps {
  formTitle: string;
  schema: FormSchema;
  initialTheme?: Partial<FormThemeConfig> | null;
  customThemes: SavedThemeRecord[];
  onSaveTheme: (theme: FormThemeConfig) => Promise<void>;
  onResetTheme: () => Promise<void>;
  onSaveCustomTheme: (name: string, theme: FormThemeConfig) => Promise<void>;
  onDeleteCustomTheme: (id: string) => Promise<void>;
  onBack: () => void;
}

export function FormDesigner({
  formTitle,
  schema,
  initialTheme,
  customThemes,
  onSaveTheme,
  onResetTheme,
  onSaveCustomTheme,
  onDeleteCustomTheme,
  onBack,
}: FormDesignerProps) {
  const designer = useFormDesigner(initialTheme, onSaveTheme);
  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">(
    "desktop",
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        designer
          .saveNow(undefined, true)
          .then(() => toast.success("Theme saved"))
          .catch(() => toast.error("Failed to save theme"));
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [designer]);

  const handleExportTheme = () => {
    const blob = new Blob([JSON.stringify(designer.theme, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(designer.theme.name || "form-theme").toLowerCase().replace(/\s+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportTheme = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        designer.applyTheme(parsed);
        toast.success("Theme imported");
      } catch {
        toast.error("Invalid theme JSON file");
      }
    };
    reader.readAsText(file);
  };

  const deviceWidthClass =
    device === "mobile"
      ? "max-w-[390px]"
      : device === "tablet"
        ? "max-w-[768px]"
        : getFormWidthClass(designer.theme.layout.formWidth);

  return (
    <div className="h-screen flex flex-col bg-gray-100 overflow-hidden">
      {/* Top Toolbar */}
      <header className="h-14 bg-white border-b border-gray-200 px-4 flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            title="Back to Builder"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-gray-900 truncate">
              Design: {formTitle}
            </h1>
          </div>

          <span className="hidden md:inline-flex items-center gap-1 text-xs shrink-0">
            {designer.saveStatus === "saving" ? (
              <span className="inline-flex items-center gap-1 text-gray-500">
                <Loader2 className="w-3 h-3 animate-spin" /> Saving...
              </span>
            ) : designer.saveStatus === "error" ? (
              <button
                type="button"
                onClick={() => designer.saveNow(undefined, true)}
                className="inline-flex items-center gap-1 text-red-600 hover:underline font-medium"
              >
                <AlertTriangle className="w-3 h-3" /> Save Failed (Retry)
              </button>
            ) : designer.isDirty ? (
              <span className="text-amber-600">Unsaved changes</span>
            ) : designer.lastSavedAt || designer.saveStatus === "saved" ? (
              <span className="inline-flex items-center gap-1 text-emerald-600">
                <Check className="w-3 h-3" /> Saved
              </span>
            ) : null}
          </span>
        </div>

        {/* Center Device Switcher */}
        <div className="hidden sm:flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setDevice("desktop")}
            className={`p-1.5 rounded-md ${
              device === "desktop"
                ? "bg-white shadow-xs text-blue-600"
                : "text-gray-500 hover:text-gray-800"
            }`}
            title="Desktop"
          >
            <Monitor className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDevice("tablet")}
            className={`p-1.5 rounded-md ${
              device === "tablet"
                ? "bg-white shadow-xs text-blue-600"
                : "text-gray-500 hover:text-gray-800"
            }`}
            title="Tablet"
          >
            <Tablet className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDevice("mobile")}
            className={`p-1.5 rounded-md ${
              device === "mobile"
                ? "bg-white shadow-xs text-blue-600"
                : "text-gray-500 hover:text-gray-800"
            }`}
            title="Mobile"
          >
            <Smartphone className="w-4 h-4" />
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={designer.undo}
            disabled={!designer.canUndo}
            title="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={designer.redo}
            disabled={!designer.canRedo}
            title="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleExportTheme}
            title="Export Theme JSON"
            className="hidden md:inline-flex"
          >
            <Download className="w-4 h-4" />
          </Button>
          <label
            className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-md hover:bg-gray-100 cursor-pointer text-gray-600"
            title="Import Theme JSON"
          >
            <Upload className="w-4 h-4" />
            <input
              type="file"
              accept=".json"
              onChange={handleImportTheme}
              className="hidden"
            />
          </label>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsFullscreen((f) => !f)}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Preview"}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              designer.resetTheme();
              await onResetTheme();
              toast.success("Theme reset to default");
            }}
            className="gap-1 hidden sm:inline-flex"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </Button>

          <Button
            size="sm"
            onClick={() =>
              designer
                .saveNow(undefined, true)
                .then(() => toast.success("Theme saved"))
                .catch(() => toast.error("Failed to save theme"))
            }
            disabled={designer.saveStatus === "saving"}
            className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Save className="w-3.5 h-3.5" /> Save
          </Button>
        </div>
      </header>

      {/* Main Editor */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {!isFullscreen && (
          <div className="hidden lg:flex">
            <ThemeCustomizerPanel
              theme={designer.theme}
              customThemes={customThemes}
              onApplyTheme={designer.applyTheme}
              onUpdateSection={designer.updateSection}
              onSaveCustomTheme={(name) =>
                onSaveCustomTheme(name, designer.theme)
              }
              onDeleteCustomTheme={onDeleteCustomTheme}
            />
          </div>
        )}

        {/* Mobile Drawer */}
        {mobilePanelOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobilePanelOpen(false)}
            />
            <div className="relative z-10 h-full bg-white shadow-2xl flex flex-col">
              <div className="p-2 border-b flex justify-end">
                <button
                  type="button"
                  onClick={() => setMobilePanelOpen(false)}
                  className="p-1 text-gray-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ThemeCustomizerPanel
                theme={designer.theme}
                customThemes={customThemes}
                onApplyTheme={designer.applyTheme}
                onUpdateSection={designer.updateSection}
                onSaveCustomTheme={(name) =>
                  onSaveCustomTheme(name, designer.theme)
                }
                onDeleteCustomTheme={onDeleteCustomTheme}
              />
            </div>
          </div>
        )}

        {/* Center Live Preview */}
        <main
          className="flex-1 overflow-y-auto p-4 sm:p-10 relative"
          style={buildBackgroundStyle(designer.theme)}
        >
          {designer.theme.branding.bgType === "image" &&
            designer.theme.branding.overlayOpacity > 0 && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundColor: designer.theme.branding.overlayColor,
                  opacity: designer.theme.branding.overlayOpacity,
                }}
              />
            )}

          <div
            className={`relative z-10 w-full ${deviceWidthClass} ${
              designer.theme.layout.contentAlign === "center" ? "mx-auto" : ""
            } rounded-xl overflow-hidden transition-all duration-300 ${
              designer.theme.layout.style === "minimal"
                ? "border border-gray-200"
                : "shadow-xl"
            }`}
            style={{ backgroundColor: designer.theme.colors.surface }}
          >
            <div
              className="h-2"
              style={{ backgroundColor: designer.theme.colors.primary }}
            />
            <div className="p-6 sm:p-10">
              <FormRenderer
                schema={schema}
                themeConfig={designer.theme}
                mode="preview"
                onSubmit={async () => {
                  toast.success("Preview submission validated!");
                }}
              />
            </div>
          </div>
        </main>
      </div>

      {/* Mobile Customize Button */}
      {!isFullscreen && (
        <div className="lg:hidden bg-white border-t border-gray-200 px-4 py-2 flex justify-center shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMobilePanelOpen(true)}
            className="gap-1.5"
          >
            <Palette className="w-4 h-4" /> Customize Theme
          </Button>
        </div>
      )}
    </div>
  );
}
