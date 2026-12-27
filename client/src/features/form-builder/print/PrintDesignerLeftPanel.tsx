import { useState } from "react";
import {
  FileText,
  Layout,
  Sliders,
  Sparkles,
  Trash2,
  BookmarkPlus,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { PAPER_SIZES_MM } from "@/features/form-builder/print/paper-sizes";
import { BUILT_IN_PRINT_TEMPLATES } from "@/features/form-builder/print/print-templates";
import type {
  PaperSize,
  PrintHistoryItem,
  PrintSettings,
  PrintTemplateItem,
} from "@/features/form-builder/types/print";

interface PrintDesignerLeftPanelProps {
  settings: PrintSettings;
  customTemplates: PrintTemplateItem[];
  printHistory: PrintHistoryItem[];
  onChange: (updater: (prev: PrintSettings) => PrintSettings) => void;
  onApplyTemplate: (tpl: PrintTemplateItem) => void;
  onSaveTemplate: (name: string, category: string) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
}

export function PrintDesignerLeftPanel({
  settings,
  customTemplates,
  printHistory,
  onChange,
  onApplyTemplate,
  onSaveTemplate,
  onDeleteTemplate,
}: PrintDesignerLeftPanelProps) {
  const [tab, setTab] = useState<"page" | "header" | "templates" | "history">(
    "page",
  );
  const [tplName, setTplName] = useState("");
  const [savingTpl, setSavingTpl] = useState(false);

  const handleSaveTpl = async () => {
    if (!tplName.trim()) return;
    setSavingTpl(true);
    try {
      await onSaveTemplate(tplName.trim(), "Custom");
      setTplName("");
    } finally {
      setSavingTpl(false);
    }
  };

  return (
    <aside className="w-72 bg-white border-r border-gray-200 flex flex-col h-full shrink-0">
      <div className="grid grid-cols-4 border-b border-gray-200 text-[11px] font-medium">
        <button
          type="button"
          onClick={() => setTab("page")}
          className={`py-2.5 flex flex-col items-center gap-0.5 border-b-2 ${
            tab === "page"
              ? "border-blue-600 text-blue-600 bg-blue-50/40"
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Page
        </button>
        <button
          type="button"
          onClick={() => setTab("header")}
          className={`py-2.5 flex flex-col items-center gap-0.5 border-b-2 ${
            tab === "header"
              ? "border-blue-600 text-blue-600 bg-blue-50/40"
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          <Layout className="w-3.5 h-3.5" />
          Header
        </button>
        <button
          type="button"
          onClick={() => setTab("templates")}
          className={`py-2.5 flex flex-col items-center gap-0.5 border-b-2 ${
            tab === "templates"
              ? "border-blue-600 text-blue-600 bg-blue-50/40"
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Templates
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          className={`py-2.5 flex flex-col items-center gap-0.5 border-b-2 ${
            tab === "history"
              ? "border-blue-600 text-blue-600 bg-blue-50/40"
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          History
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {tab === "page" && (
          <>
            <div className="space-y-1.5">
              <Label className="text-xs">Paper Size</Label>
              <select
                value={settings.paperSize}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    paperSize: e.target.value as PaperSize,
                  }))
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                {Object.entries(PAPER_SIZES_MM).map(([key, info]) => (
                  <option key={key} value={key}>
                    {info.label}
                  </option>
                ))}
                <option value="Custom">Custom Size</option>
              </select>
            </div>

            {settings.paperSize === "Custom" && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-[11px]">Width ({settings.unit})</Label>
                  <Input
                    type="number"
                    value={settings.customWidth}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        customWidth: Number(e.target.value) || 210,
                      }))
                    }
                    className="h-7 text-xs mt-1"
                  />
                </div>
                <div>
                  <Label className="text-[11px]">
                    Height ({settings.unit})
                  </Label>
                  <Input
                    type="number"
                    value={settings.customHeight}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        customHeight: Number(e.target.value) || 297,
                      }))
                    }
                    className="h-7 text-xs mt-1"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Orientation</Label>
                <select
                  value={settings.orientation}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      orientation: e.target.value as "portrait" | "landscape",
                    }))
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white mt-1"
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>
              <div>
                <Label className="text-xs">Unit</Label>
                <select
                  value={settings.unit}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      unit: e.target.value as "mm" | "in",
                    }))
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white mt-1"
                >
                  <option value="mm">Millimeters (mm)</option>
                  <option value="in">Inches (in)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-gray-100">
              <Label className="text-xs">Margins ({settings.unit})</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["top", "right", "bottom", "left"] as const).map((side) => (
                  <div key={side}>
                    <span className="text-[10px] text-gray-500 capitalize">
                      {side}
                    </span>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={settings.margins[side]}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          margins: {
                            ...prev.margins,
                            [side]: Number(e.target.value) || 0,
                          },
                        }))
                      }
                      className="h-7 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-gray-100">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Columns</Label>
                  <select
                    value={settings.layout.columns}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        layout: {
                          ...prev.layout,
                          columns: Number(e.target.value) as 1 | 2 | 3,
                        },
                      }))
                    }
                    className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white mt-1"
                  >
                    <option value={1}>1 Column</option>
                    <option value={2}>2 Columns</option>
                    <option value={3}>3 Columns</option>
                  </select>
                </div>
                <div>
                  <Label className="text-xs">Color Mode</Label>
                  <select
                    value={settings.layout.colorMode}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        layout: {
                          ...prev.layout,
                          colorMode: e.target.value as "color" | "grayscale",
                        },
                      }))
                    }
                    className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white mt-1"
                  >
                    <option value="color">Color</option>
                    <option value="grayscale">Grayscale</option>
                  </select>
                </div>
              </div>

              <div>
                <Label className="text-xs">
                  Print Scale ({settings.scale}%)
                </Label>
                <input
                  type="range"
                  min={50}
                  max={130}
                  value={settings.scale}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      scale: Number(e.target.value),
                    }))
                  }
                  className="w-full mt-1"
                />
              </div>

              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Question Numbers</span>
                <input
                  type="checkbox"
                  checked={settings.layout.showQuestionNumbers}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      layout: {
                        ...prev.layout,
                        showQuestionNumbers: e.target.checked,
                      },
                    }))
                  }
                />
              </label>

              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Page Border</span>
                <input
                  type="checkbox"
                  checked={settings.pageBorder.enabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      pageBorder: {
                        ...prev.pageBorder,
                        enabled: e.target.checked,
                      },
                    }))
                  }
                />
              </label>

              <div className="flex items-center justify-between">
                <Label className="text-xs">Page Background</Label>
                <input
                  type="color"
                  value={settings.pageBackground}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      pageBackground: e.target.value,
                    }))
                  }
                  className="w-8 h-6 rounded border border-gray-200 cursor-pointer"
                />
              </div>
            </div>
          </>
        )}

        {tab === "header" && (
          <>
            <div className="space-y-2">
              <label className="flex items-center justify-between font-medium">
                <span>Show Header</span>
                <input
                  type="checkbox"
                  checked={settings.header.enabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      header: { ...prev.header, enabled: e.target.checked },
                    }))
                  }
                />
              </label>
              {settings.header.enabled && (
                <div className="space-y-2 pl-2 border-l-2 border-gray-100">
                  <label className="flex items-center justify-between">
                    <span>Show Form Title</span>
                    <input
                      type="checkbox"
                      checked={settings.header.showFormTitle}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          header: {
                            ...prev.header,
                            showFormTitle: e.target.checked,
                          },
                        }))
                      }
                    />
                  </label>
                  <div>
                    <Label className="text-[11px]">
                      Subtitle / Header Text
                    </Label>
                    <Input
                      value={settings.header.text}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          header: { ...prev.header, text: e.target.value },
                        }))
                      }
                      placeholder="Organization / Form Subtitle"
                      className="h-7 text-xs mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Alignment</Label>
                    <select
                      value={settings.header.alignment}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          header: {
                            ...prev.header,
                            alignment: e.target.value as
                              "left" | "center" | "right",
                          },
                        }))
                      }
                      className="w-full h-7 rounded border border-gray-200 px-2 text-xs mt-1"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-gray-100">
              <label className="flex items-center justify-between font-medium">
                <span>Show Footer</span>
                <input
                  type="checkbox"
                  checked={settings.footer.enabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, enabled: e.target.checked },
                    }))
                  }
                />
              </label>
              {settings.footer.enabled && (
                <div className="space-y-2 pl-2 border-l-2 border-gray-100">
                  <div>
                    <Label className="text-[11px]">Footer Text</Label>
                    <Input
                      value={settings.footer.text}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          footer: { ...prev.footer, text: e.target.value },
                        }))
                      }
                      placeholder="Confidential / Official Use"
                      className="h-7 text-xs mt-1"
                    />
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Include Date</span>
                    <input
                      type="checkbox"
                      checked={settings.footer.showTimestamp}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          footer: {
                            ...prev.footer,
                            showTimestamp: e.target.checked,
                          },
                        }))
                      }
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-gray-100">
              <label className="flex items-center justify-between font-medium">
                <span>Page Numbering</span>
                <input
                  type="checkbox"
                  checked={settings.pageNumbering.enabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      pageNumbering: {
                        ...prev.pageNumbering,
                        enabled: e.target.checked,
                      },
                    }))
                  }
                />
              </label>
              {settings.pageNumbering.enabled && (
                <select
                  value={settings.pageNumbering.format}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      pageNumbering: {
                        ...prev.pageNumbering,
                        format: e.target.value as any,
                      },
                    }))
                  }
                  className="w-full h-7 rounded border border-gray-200 px-2 text-xs"
                >
                  <option value="page_x_of_y">Page 1 of N</option>
                  <option value="page_x">Page 1</option>
                  <option value="x_slash_y">1 / N</option>
                </select>
              )}
            </div>
          </>
        )}

        {tab === "templates" && (
          <div className="space-y-3">
            <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-200 space-y-2">
              <Label className="text-[11px] font-semibold">
                Save Current Layout as Template
              </Label>
              <div className="flex gap-1.5">
                <Input
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Template name..."
                  className="h-7 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={savingTpl || !tplName.trim()}
                  onClick={handleSaveTpl}
                  className="h-7 px-2.5 text-xs"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            {customTemplates.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-gray-500 uppercase">
                  Saved Custom Templates
                </p>
                {customTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-2 rounded-lg border border-gray-200 hover:border-blue-400 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => onApplyTemplate(tpl)}
                      className="text-left flex-1 min-w-0"
                    >
                      <p className="font-semibold text-gray-900 truncate">
                        {tpl.name}
                      </p>
                      <p className="text-[10px] text-gray-500">
                        {tpl.category}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTemplate(tpl.id)}
                      className="p-1 text-gray-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-gray-500 uppercase">
                Built-In Print Templates ({BUILT_IN_PRINT_TEMPLATES.length})
              </p>
              {BUILT_IN_PRINT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onApplyTemplate(tpl)}
                  className={`w-full text-left p-2.5 rounded-lg border transition-all ${
                    settings.printTheme === tpl.id
                      ? "border-blue-500 bg-blue-50/50"
                      : "border-gray-200 hover:border-blue-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-gray-900">
                      {tpl.name}
                    </span>
                    <span className="text-[10px] bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">
                      {tpl.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {tpl.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "history" && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-gray-500 uppercase">
              Recent Print & Export History
            </p>
            {printHistory.length === 0 ? (
              <p className="text-gray-400 text-xs py-6 text-center">
                No exports or prints recorded yet.
              </p>
            ) : (
              printHistory.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-lg border border-gray-200 space-y-0.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-gray-800 capitalize">
                      {item.action.replace("_", " ")}
                    </span>
                    <span className="text-[10px] bg-gray-100 px-1.5 py-0.5 rounded uppercase">
                      {item.mode}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500">
                    {item.paperSize} • {item.pageCount}{" "}
                    {item.pageCount === 1 ? "page" : "pages"}
                  </p>
                  <p className="text-[10px] text-gray-400">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
