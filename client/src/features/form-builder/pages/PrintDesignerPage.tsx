import { useEffect, useState, useMemo, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Save,
  Printer,
  Download,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Sliders,
  Settings2,
  X,
  Loader2,
  Eye,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { formsService } from "@/features/forms/api/forms.service";
import {
  printService,
  triggerBlobDownload,
} from "@/features/form-builder/api/print.service";
import {
  mergePrintSettings,
  getPaperDimensionsPx,
} from "@/features/form-builder/print/paper-sizes";
import { paginateFormForPrint } from "@/features/form-builder/print/print-pagination";
import { PrintableFormDocument } from "@/features/form-builder/print/PrintableFormDocument";
import { PrintDesignerLeftPanel } from "@/features/form-builder/print/PrintDesignerLeftPanel";
import { PrintDesignerRightPanel } from "@/features/form-builder/print/PrintDesignerRightPanel";
import { PrintDesignerSkeleton } from "@/features/form-builder/components/PrintDesignerSkeleton";
import type {
  FormField,
  FormSchema,
} from "@/features/form-builder/types/schema";
import type {
  PrintHistoryItem,
  PrintSettings,
  PrintTemplateItem,
} from "@/features/form-builder/types/print";

export function PrintDesignerPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialMode =
    searchParams.get("mode") === "filled"
      ? "filled"
      : searchParams.get("mode") === "fill"
        ? "fill"
        : "blank";

  const [schema, setSchema] = useState<FormSchema | null>(null);
  const [formSlug, setFormSlug] = useState("form");
  const [settings, setSettings] = useState<PrintSettings>(() =>
    mergePrintSettings(null),
  );
  const [history, setHistory] = useState<PrintSettings[]>([]);
  const [future, setFuture] = useState<PrintHistoryStack>([]);
  const [mode, setMode] = useState<"blank" | "filled" | "fill">(initialMode);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.85);
  const [activePage, setActivePage] = useState<number | "all">("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [previewingPdf, setPreviewingPdf] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<{
    blob: Blob;
    url: string;
    filename: string;
  } | null>(null);
  const [customTemplates, setCustomTemplates] = useState<PrintTemplateItem[]>(
    [],
  );
  const [printHistory, setPrintHistory] = useState<PrintHistoryItem[]>([]);
  const [mobileDrawer, setMobileDrawer] = useState<"left" | "right" | null>(
    null,
  );

  useEffect(() => {
    async function load() {
      if (!id) return;
      try {
        const [formRes, tplRes, histRes] = await Promise.all([
          formsService.getById(id),
          printService.getTemplates(id).catch(() => ({ data: { data: [] } })),
          printService.getHistory(id).catch(() => ({ data: { data: [] } })),
        ]);
        const form = formRes.data.data;
        const version =
          form.currentVersion ||
          (typeof form.currentVersionId === "object"
            ? form.currentVersionId
            : null);

        if (version?.schema) {
          setSchema(version.schema);
        }
        setFormSlug(form.slug || "form");
        setSettings(mergePrintSettings(form.printSettings));
        setCustomTemplates(tplRes.data?.data || []);
        setPrintHistory(histRes.data?.data || []);

        const subId = searchParams.get("submissionId");
        if (subId) {
          const subRes = await printService.getSubmissionPrintData(id, subId);
          if (subRes.data?.data?.submission?.data) {
            setAnswers(subRes.data.data.submission.data);
            setMode("filled");
          }
        }
      } catch (err) {
        console.error(err);
        toast.error("Failed to load print designer");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, searchParams]);

  const updateSettingsWithHistory = useCallback(
    (updater: (prev: PrintSettings) => PrintSettings) => {
      setSettings((prev) => {
        const next = updater(prev);
        setHistory((h) => [...h.slice(-29), prev]);
        setFuture([]);
        return next;
      });
    },
    [],
  );

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [settings, ...f]);
    setSettings(prev);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, settings]);
    setSettings(next);
  };

  const handleSave = async () => {
    if (!id) return;
    setSaving(true);
    try {
      await printService.updateSettings(id, settings);
      toast.success("Print settings saved");
    } catch {
      toast.error("Failed to save print settings");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    return () => {
      if (pdfPreview?.url) {
        window.URL.revokeObjectURL(pdfPreview.url);
      }
    };
  }, [pdfPreview]);

  const handlePreviewPdf = async () => {
    if (!id) return;
    setPreviewingPdf(true);
    try {
      const pdfMode = mode === "blank" ? "blank" : "filled";
      const blob = await printService.generatePdfBlob(id, {
        mode: pdfMode,
        answers: pdfMode === "filled" ? answers : undefined,
        printSettings: settings,
      });
      const url = window.URL.createObjectURL(blob);
      setPdfPreview((prev) => {
        if (prev?.url) window.URL.revokeObjectURL(prev.url);
        return { blob, url, filename: `${formSlug}-${pdfMode}.pdf` };
      });
      const histRes = await printService.getHistory(id);
      setPrintHistory(histRes.data?.data || []);
    } catch {
      toast.error("Failed to generate PDF preview");
    } finally {
      setPreviewingPdf(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!id) return;
    setExporting(true);
    try {
      const pdfMode = mode === "blank" ? "blank" : "filled";
      await printService.exportPdf(
        id,
        {
          mode: pdfMode,
          answers: pdfMode === "filled" ? answers : undefined,
          printSettings: settings,
        },
        `${formSlug}-${pdfMode}.pdf`,
      );
      toast.success("PDF downloaded");
      const histRes = await printService.getHistory(id);
      setPrintHistory(histRes.data?.data || []);
    } catch {
      toast.error("Failed to export PDF");
    } finally {
      setExporting(false);
    }
  };

  const handleDirectPrint = () => {
    window.print();
  };

  const pages = useMemo(() => {
    if (!schema) return [];
    return paginateFormForPrint(
      schema,
      settings,
      mode === "blank" ? "blank" : "filled",
      answers,
    );
  }, [schema, settings, mode, answers]);

  const selectedField: FormField | null = useMemo(() => {
    if (!schema || !selectedFieldId) return null;
    for (const sec of schema.sections || []) {
      const found = sec.fields?.find((f) => f.id === selectedFieldId);
      if (found) return found;
    }
    return null;
  }, [schema, selectedFieldId]);

  const dims = useMemo(() => getPaperDimensionsPx(settings), [settings]);

  if (loading) {
    return <PrintDesignerSkeleton />;
  }

  if (!schema) {
    return (
      <div className="h-screen flex items-center justify-center text-sm text-red-500">
        Form schema not found
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-gray-100 overflow-hidden">
      {/* Dynamic @page CSS for direct printing */}
      <style>{`
        @media print {
          @page {
            size: ${dims.widthMm}mm ${dims.heightMm}mm;
            margin: 0;
          }
        }
      `}</style>

      {/* Top Toolbar (hidden on print) */}
      <header className="no-print h-14 bg-white border-b border-gray-200 px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/forms/${id}/builder`)}
            className="gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Builder</span>
          </Button>

          <div className="hidden md:flex items-center border-l pl-2 gap-1">
            <Button
              variant="ghost"
              size="icon"
              disabled={history.length === 0}
              onClick={handleUndo}
              title="Undo"
              className="h-8 w-8"
            >
              <Undo2 className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={future.length === 0}
              onClick={handleRedo}
              title="Redo"
              className="h-8 w-8"
            >
              <Redo2 className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center bg-gray-100 p-0.5 rounded-lg text-xs">
          {(
            [
              { id: "blank", label: "Blank" },
              { id: "fill", label: "Paper Fill" },
              { id: "filled", label: "Filled" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                mode === m.id
                  ? "bg-white text-gray-900 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Zoom & Actions */}
        <div className="flex items-center gap-1.5">
          <div className="hidden lg:flex items-center gap-1 border rounded-md px-1.5 py-0.5 bg-gray-50">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))
              }
              className="p-1 text-gray-600 hover:text-gray-900"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-medium w-10 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))
              }
              className="p-1 text-gray-600 hover:text-gray-900"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleSave}
            disabled={saving}
            className="gap-1.5 h-8 text-xs"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">Save</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleDirectPrint}
            className="gap-1.5 h-8 text-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Print</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handlePreviewPdf}
            disabled={previewingPdf}
            className="gap-1.5 h-8 text-xs"
            title="Preview generated PDF before downloading"
          >
            {previewingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">PDF Preview</span>
          </Button>

          <Button
            size="sm"
            onClick={handleDownloadPdf}
            disabled={exporting}
            className="gap-1.5 h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white"
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>PDF</span>
          </Button>

          {/* Mobile panel toggles */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileDrawer("left")}
            className="lg:hidden h-8 w-8"
          >
            <Sliders className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileDrawer("right")}
            className="lg:hidden h-8 w-8"
          >
            <Settings2 className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* Main 3-panel body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className="no-print hidden lg:flex">
          <PrintDesignerLeftPanel
            settings={settings}
            customTemplates={customTemplates}
            printHistory={printHistory}
            onChange={updateSettingsWithHistory}
            onApplyTemplate={(tpl) => {
              updateSettingsWithHistory((prev) =>
                mergePrintSettings({
                  ...prev,
                  ...(tpl.printSettings || {}),
                  printTheme: tpl.id,
                }),
              );
              toast.success(`Applied "${tpl.name}"`);
            }}
            onSaveTemplate={async (name, category) => {
              if (!id) return;
              const res = await printService.createTemplate(id, {
                name,
                category,
                printSettings: settings,
              });
              setCustomTemplates((prev) => [res.data.data, ...prev]);
              toast.success("Template saved");
            }}
            onDeleteTemplate={async (tplId) => {
              if (!id) return;
              await printService.deleteTemplate(id, tplId);
              setCustomTemplates((prev) => prev.filter((t) => t.id !== tplId));
              toast.success("Template deleted");
            }}
          />
        </div>

        {/* Center Preview */}
        <main
          className="flex-1 overflow-auto p-6 sm:p-8 flex flex-col items-center"
          onClick={() => setSelectedFieldId(null)}
        >
          {/* Page Navigation Bar */}
          {pages.length > 1 && (
            <div className="no-print mb-4 flex items-center gap-2 bg-white border border-gray-200 rounded-full px-3 py-1 shadow-xs text-xs">
              <button
                type="button"
                onClick={() => setActivePage("all")}
                className={`px-2 py-0.5 rounded-full ${
                  activePage === "all"
                    ? "bg-blue-600 text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                All ({pages.length})
              </button>
              <button
                type="button"
                disabled={activePage === "all" || activePage <= 1}
                onClick={() =>
                  setActivePage((p) => (p === "all" ? 1 : Math.max(1, p - 1)))
                }
                className="p-0.5 disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span>
                {activePage === "all"
                  ? `${pages.length} Pages`
                  : `Page ${activePage} / ${pages.length}`}
              </span>
              <button
                type="button"
                disabled={activePage === "all" || activePage >= pages.length}
                onClick={() =>
                  setActivePage((p) =>
                    p === "all" ? 1 : Math.min(pages.length, p + 1),
                  )
                }
                className="p-0.5 disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <PrintableFormDocument
            schema={schema}
            printSettings={settings}
            mode={mode}
            answers={answers}
            onChange={(fieldId, val) =>
              setAnswers((prev) => ({ ...prev, [fieldId]: val }))
            }
            selectedFieldId={selectedFieldId}
            onSelectField={(fId) => setSelectedFieldId(fId)}
            zoom={zoom}
            activePage={activePage}
          />
        </main>

        <div className="no-print hidden lg:flex">
          <PrintDesignerRightPanel
            field={selectedField}
            config={
              selectedField
                ? {
                    ...settings.defaultFieldStyle,
                    ...(settings.fields?.[selectedField.id] || {}),
                  }
                : {}
            }
            onUpdateConfig={(fieldId, patch) =>
              updateSettingsWithHistory((prev) => ({
                ...prev,
                fields: {
                  ...prev.fields,
                  [fieldId]: {
                    ...(prev.fields?.[fieldId] || {}),
                    ...patch,
                  },
                },
              }))
            }
            onResetField={(fieldId) =>
              updateSettingsWithHistory((prev) => {
                const copy = { ...(prev.fields || {}) };
                delete copy[fieldId];
                return { ...prev, fields: copy };
              })
            }
          />
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileDrawer && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileDrawer(null)}
          />
          <div className="relative z-10 h-full bg-white shadow-2xl flex flex-col">
            <div className="p-2 border-b flex justify-end">
              <button
                type="button"
                onClick={() => setMobileDrawer(null)}
                className="p-1 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {mobileDrawer === "left" ? (
              <PrintDesignerLeftPanel
                settings={settings}
                customTemplates={customTemplates}
                printHistory={printHistory}
                onChange={updateSettingsWithHistory}
                onApplyTemplate={(tpl) => {
                  updateSettingsWithHistory((prev) =>
                    mergePrintSettings({
                      ...prev,
                      ...(tpl.printSettings || {}),
                      printTheme: tpl.id,
                    }),
                  );
                  setMobileDrawer(null);
                }}
                onSaveTemplate={async (name, category) => {
                  if (!id) return;
                  const res = await printService.createTemplate(id, {
                    name,
                    category,
                    printSettings: settings,
                  });
                  setCustomTemplates((prev) => [res.data.data, ...prev]);
                }}
                onDeleteTemplate={async (tplId) => {
                  if (!id) return;
                  await printService.deleteTemplate(id, tplId);
                  setCustomTemplates((prev) =>
                    prev.filter((t) => t.id !== tplId),
                  );
                }}
              />
            ) : (
              <PrintDesignerRightPanel
                field={selectedField}
                config={
                  selectedField
                    ? {
                        ...settings.defaultFieldStyle,
                        ...(settings.fields?.[selectedField.id] || {}),
                      }
                    : {}
                }
                onUpdateConfig={(fieldId, patch) =>
                  updateSettingsWithHistory((prev) => ({
                    ...prev,
                    fields: {
                      ...prev.fields,
                      [fieldId]: {
                        ...(prev.fields?.[fieldId] || {}),
                        ...patch,
                      },
                    },
                  }))
                }
                onResetField={(fieldId) =>
                  updateSettingsWithHistory((prev) => {
                    const copy = { ...(prev.fields || {}) };
                    delete copy[fieldId];
                    return { ...prev, fields: copy };
                  })
                }
              />
            )}
          </div>
        </div>
      )}

      {/* PDF Preview Modal */}
      <Dialog
        open={!!pdfPreview}
        onOpenChange={(open) => {
          if (!open) setPdfPreview(null);
        }}
      >
        <DialogContent className="max-w-5xl h-[88vh] flex flex-col p-0 overflow-hidden bg-gray-100">
          <DialogHeader className="px-5 py-3 bg-white border-b border-gray-200 flex flex-row items-center justify-between shrink-0">
            <DialogTitle className="text-sm font-semibold text-gray-900">
              PDF Document Preview — {settings.paperSize} ({settings.orientation})
            </DialogTitle>
            {pdfPreview && (
              <Button
                size="sm"
                onClick={() => {
                  triggerBlobDownload(pdfPreview.blob, pdfPreview.filename);
                  toast.success("PDF downloaded");
                }}
                className="h-8 text-xs gap-1.5 bg-blue-600 hover:bg-blue-700 text-white mr-6"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </Button>
            )}
          </DialogHeader>
          <div className="flex-1 bg-slate-800">
            {pdfPreview && (
              <iframe
                src={pdfPreview.url}
                title="PDF Preview"
                className="w-full h-full border-0"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type PrintHistoryStack = PrintSettings[];
