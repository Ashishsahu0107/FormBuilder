import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useFormQuery } from "@/features/form-builder/hooks/useFormQuery";
import { printService } from "@/features/form-builder/api/print.service";
import { FormRenderer } from "@/features/form-builder/components/FormRenderer";
import { PrintableFormDocument } from "@/features/form-builder/print/PrintableFormDocument";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { mergeThemeConfig } from "@/features/form-builder/utils/themes";
import {
  mergePrintSettings,
  getPaperDimensionsPx,
} from "@/features/form-builder/print/paper-sizes";
import { buildBackgroundStyle } from "@/features/form-builder/utils/theme-tokens";
import type { FormSchema } from "@/features/form-builder/types/schema";
import {
  ArrowLeft,
  Monitor,
  Smartphone,
  Tablet,
  Printer,
  Download,
  FileText,
  PenLine,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";

export function PreviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: form, isLoading: loading } = useFormQuery(id);

  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">(
    "desktop",
  );
  const [viewMode, setViewMode] = useState<
    "online" | "paper-fill" | "print-blank" | "print-filled"
  >("online");
  const [sharedAnswers, setSharedAnswers] = useState<Record<string, unknown>>(
    {},
  );
  const [exporting, setExporting] = useState(false);
  const printWorkspaceRef = useRef<HTMLDivElement | null>(null);
  const [printContainerWidth, setPrintContainerWidth] = useState(0);

  useEffect(() => {
    const el = printWorkspaceRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? el.clientWidth;
      if (w > 0) setPrintContainerWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode]);

  const version =
    form?.currentVersion ||
    (form && typeof form.currentVersionId === "object"
      ? (form.currentVersionId as any)
      : null);
  const schema: FormSchema | null = version?.schema || null;
  const formSlug = form?.slug || "form";
  const rawTheme = form?.themeConfig || version?.schema?.settings?.themeConfig;
  const themeConfig = rawTheme ? mergeThemeConfig(rawTheme as any) : null;
  const schemaPaper = version?.schema?.settings?.paperLayout;
  const printSettings = mergePrintSettings({
    ...(schemaPaper?.paperSize ? { paperSize: schemaPaper.paperSize } : {}),
    ...(schemaPaper?.orientation
      ? { orientation: schemaPaper.orientation }
      : {}),
    ...(schemaPaper?.customWidth
      ? { customWidth: schemaPaper.customWidth }
      : {}),
    ...(schemaPaper?.customHeight
      ? { customHeight: schemaPaper.customHeight }
      : {}),
    ...(schemaPaper?.margins ? { margins: schemaPaper.margins } : {}),
    ...(form?.printSettings || {}),
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 p-6 sm:p-10 flex justify-center">
        <div className="w-full max-w-3xl bg-white rounded-xl border border-gray-200 p-8 space-y-6 h-fit">
          <div className="space-y-2 border-b border-gray-100 pb-4">
            <Skeleton className="h-7 w-60" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-10 w-full rounded-md" />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (!schema) {
    return (
      <div className="flex h-screen items-center justify-center">
        No schema found
      </div>
    );
  }

  const theme = themeConfig || mergeThemeConfig(null);
  const dims = getPaperDimensionsPx(printSettings);
  const printZoom =
    printContainerWidth > 0
      ? Math.min(0.9, Math.max(0.32, (printContainerWidth - 32) / dims.widthPx))
      : 0.9;
  const deviceWidth =
    device === "mobile"
      ? "max-w-[375px]"
      : device === "tablet"
        ? "max-w-[768px]"
        : "max-w-4xl";

  const handleExportPdf = async () => {
    if (!id) return;
    setExporting(true);
    try {
      const pdfMode = viewMode === "print-blank" ? "blank" : "filled";
      await printService.exportPdf(
        id,
        {
          mode: pdfMode,
          answers: pdfMode === "filled" ? sharedAnswers : undefined,
          printSettings,
        },
        `${formSlug}-${pdfMode}.pdf`,
      );
      toast.success("PDF downloaded");
    } catch {
      toast.error("Failed to export PDF");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <style>{`
        @media print {
          @page {
            size: ${dims.widthMm}mm ${dims.heightMm}mm;
            margin: 0;
          }
        }
      `}</style>

      <header className="no-print bg-white border-b border-gray-200 h-14 px-4 flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(`/forms/${id}/builder`)}
          className="gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Back to Builder</span>
        </Button>

        {/* Online vs Paper Fill vs Print Preview Mode Switcher */}
        <div className="flex items-center bg-gray-100 p-0.5 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setViewMode("online")}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 ${
              viewMode === "online"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-600"
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            Online
          </button>
          <button
            type="button"
            onClick={() => setViewMode("paper-fill")}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 ${
              viewMode === "paper-fill"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-600"
            }`}
          >
            <PenLine className="w-3.5 h-3.5" />
            Paper Fill
          </button>
          <button
            type="button"
            onClick={() => setViewMode("print-blank")}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 ${
              viewMode === "print-blank"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-600"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Blank Print
          </button>
          <button
            type="button"
            onClick={() => setViewMode("print-filled")}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1 ${
              viewMode === "print-filled"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-600"
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            Filled Print
          </button>
        </div>

        <div className="flex items-center gap-2">
          {viewMode === "online" ? (
            <div className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => setDevice("desktop")}
                className={`p-1.5 rounded ${device === "desktop" ? "bg-gray-100" : ""}`}
              >
                <Monitor className="w-4 h-4 text-gray-600" />
              </button>
              <button
                type="button"
                onClick={() => setDevice("tablet")}
                className={`p-1.5 rounded ${device === "tablet" ? "bg-gray-100" : ""}`}
              >
                <Tablet className="w-4 h-4 text-gray-600" />
              </button>
              <button
                type="button"
                onClick={() => setDevice("mobile")}
                className={`p-1.5 rounded ${device === "mobile" ? "bg-gray-100" : ""}`}
              >
                <Smartphone className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="gap-1.5 h-8 text-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </Button>
              <Button
                size="sm"
                onClick={handleExportPdf}
                disabled={exporting}
                className="gap-1.5 h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Download className="w-3.5 h-3.5" />
                {exporting ? "Exporting..." : "PDF"}
              </Button>
            </>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/forms/${id}/print-designer`)}
            className="hidden sm:inline-flex h-8 text-xs"
          >
            Print Designer
          </Button>
        </div>
      </header>

      {viewMode === "online" ? (
        <main
          className="flex-1 overflow-y-auto p-6 sm:p-10 flex justify-center relative"
          style={buildBackgroundStyle(theme)}
        >
          <div
            className={`relative z-10 w-full ${
              device === "desktop" && schema.settings?.paperLayout?.enabled
                ? ""
                : deviceWidth
            } shadow-xl rounded-xl h-fit p-6 sm:p-8 transition-all duration-300`}
            style={{
              backgroundColor: theme.colors.surface,
              maxWidth:
                device === "desktop" && schema.settings?.paperLayout?.enabled
                  ? `${dims.widthPx}px`
                  : undefined,
            }}
          >
            <FormRenderer
              schema={schema}
              themeConfig={theme}
              mode="preview"
              initialValues={sharedAnswers}
              onSubmit={async (vals) => {
                setSharedAnswers(vals);
                toast.success(
                  "Preview answers captured (switch to Paper Fill or Filled Print to see them!)",
                );
              }}
            />
          </div>
        </main>
      ) : (
        <main
          ref={printWorkspaceRef}
          className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-10 flex justify-center bg-gray-100"
        >
          <PrintableFormDocument
            schema={schema}
            printSettings={printSettings}
            mode={
              viewMode === "paper-fill"
                ? "fill"
                : viewMode === "print-blank"
                  ? "blank"
                  : "filled"
            }
            answers={sharedAnswers}
            onChange={(fieldId, val) =>
              setSharedAnswers((prev) => ({ ...prev, [fieldId]: val }))
            }
            zoom={printZoom}
          />
        </main>
      )}
    </div>
  );
}
