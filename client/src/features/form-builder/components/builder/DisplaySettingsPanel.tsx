import { DisplaySettingsPrintSection } from "./DisplaySettingsPrintSection";
import { useState } from "react";
import { Eye, Monitor, Printer } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Button } from "@/shared/components/ui/button";
import { FieldRenderer } from "@/features/form-builder/fields/FieldRenderer";
import { PrintableFieldRenderer } from "@/features/form-builder/print/PrintableFieldRenderer";
import {
  LIVE_INPUT_STYLE_OPTIONS,
  
  resolveEffectivePrintConfig,
} from "@/features/form-builder/utils/display-settings";
import type {
  FormField,
  LiveDisplaySettings,
  PrintDisplaySettings,
} from "@/features/form-builder/types/schema";

interface DisplaySettingsPanelProps {
  field: FormField;
  onUpdateField: (fieldId: string, updates: Partial<FormField>) => void;
  onPreviewLive?: () => void;
  onPreviewPrint?: () => void;
}

const CHOICE_TYPES = new Set(["radio", "checkbox", "yesno"]);

export function DisplaySettingsPanel({
  field,
  onUpdateField,
  onPreviewLive,
  onPreviewPrint,
}: DisplaySettingsPanelProps) {
  const [displayMode, setDisplayMode] = useState<"live" | "print">("live");

  const live = field.liveDisplay || {};
  const print = field.printDisplay || {};

  const updateLive = (patch: Partial<LiveDisplaySettings>) => {
    onUpdateField(field.id, {
      liveDisplay: { ...live, ...patch },
    });
  };

  const updatePrint = (patch: Partial<PrintDisplaySettings>) => {
    onUpdateField(field.id, {
      printDisplay: { ...print, ...patch },
    });
  };

  const effectivePrintConfig = resolveEffectivePrintConfig(field);

  return (
    <div className="space-y-3.5">
      {/* Sub-mode Toggle: Live Form vs Print Preview */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-gray-100 border border-gray-200">
        <button
          type="button"
          onClick={() => setDisplayMode("live")}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors ${
            displayMode === "live"
              ? "bg-white text-blue-600 shadow-2xs"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          <Monitor className="w-3.5 h-3.5" />
          Live Form
        </button>
        <button
          type="button"
          onClick={() => setDisplayMode("print")}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors ${
            displayMode === "print"
              ? "bg-white text-blue-600 shadow-2xs"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          <Printer className="w-3.5 h-3.5" />
          Print Preview
        </button>
      </div>

      {displayMode === "live" ? (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Input Style</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {LIVE_INPUT_STYLE_OPTIONS.map((opt) => {
                const active = (live.inputStyle || "default") === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateLive({ inputStyle: opt.value })}
                    className={`py-1.5 px-2 rounded-md border text-xs font-medium transition-colors ${
                      active
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Label Position</Label>
              <select
                value={live.labelPosition || "top"}
                onChange={(e) =>
                  updateLive({
                    labelPosition: e.target
                      .value as LiveDisplaySettings["labelPosition"],
                  })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="top">Top</option>
                <option value="left">Left</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Field Width</Label>
              <select
                value={live.width || field.layout?.width || "full"}
                onChange={(e) =>
                  updateLive({
                    width: e.target.value as LiveDisplaySettings["width"],
                  })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="full">Full (100%)</option>
                <option value="half">Half (50%)</option>
                <option value="third">One-third (33%)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Alignment</Label>
            <div className="grid grid-cols-3 gap-1.5">
              {(["left", "center", "right"] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  onClick={() => updateLive({ alignment: al })}
                  className={`py-1 rounded-md border text-xs capitalize ${
                    (live.alignment || "left") === al
                      ? "border-blue-500 bg-blue-50 text-blue-700 font-medium"
                      : "border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {al}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Placeholder</Label>
            <Input
              value={field.placeholder || ""}
              onChange={(e) =>
                onUpdateField(field.id, { placeholder: e.target.value })
              }
              placeholder="Enter placeholder..."
              className="h-8 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Help Text</Label>
            <Input
              value={field.description || ""}
              onChange={(e) =>
                onUpdateField(field.id, { description: e.target.value })
              }
              placeholder="Helper text below label..."
              className="h-8 text-xs"
            />
          </div>

          {field.type === "textarea" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Textarea Rows</Label>
              <Input
                type="number"
                min={2}
                max={12}
                value={live.rows || (field.config?.rows as number) || 4}
                onChange={(e) =>
                  updateLive({
                    rows: Math.max(2, Math.min(12, Number(e.target.value) || 4)),
                  })
                }
                className="h-8 text-xs"
              />
            </div>
          )}

          {CHOICE_TYPES.has(field.type) && (
            <div className="space-y-1.5">
              <Label className="text-xs">Options Layout</Label>
              <select
                value={live.optionsLayout || "vertical"}
                onChange={(e) =>
                  updateLive({
                    optionsLayout: e.target
                      .value as LiveDisplaySettings["optionsLayout"],
                  })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="vertical">Vertical</option>
                <option value="horizontal">Horizontal</option>
              </select>
            </div>
          )}

          {field.type === "table" && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="flex items-center gap-1.5 text-xs text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={
                    live.showHeader ?? field.tableConfig?.showHeader ?? true
                  }
                  onChange={(e) => updateLive({ showHeader: e.target.checked })}
                  className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600"
                />
                Live Header
              </label>
              <label className="flex items-center gap-1.5 text-xs text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={live.bordered ?? field.tableConfig?.bordered ?? true}
                  onChange={(e) => updateLive({ bordered: e.target.checked })}
                  className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600"
                />
                Live Borders
              </label>
            </div>
          )}
        </div>
      ) : (
        <DisplaySettingsPrintSection
          field={field}
          print={print}
          updatePrint={updatePrint}
        />
      )}

      {/* Instant Field Preview */}
      <div className="pt-2 border-t border-gray-100 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
            Instant {displayMode === "live" ? "Live" : "Print"} Preview
          </span>
        </div>
        <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
          {displayMode === "live" ? (
            <FieldRenderer field={field} mode="preview" />
          ) : (
            <div className="bg-white border border-gray-200 rounded p-2.5">
              <PrintableFieldRenderer
                field={field}
                config={effectivePrintConfig}
                questionNumber={1}
                showQuestionNumbers={true}
                mode="blank"
              />
            </div>
          )}
        </div>
      </div>

      {/* Preview Mode Actions */}
      {(onPreviewLive || onPreviewPrint) && (
        <div className="grid grid-cols-2 gap-2 pt-1">
          {onPreviewLive && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onPreviewLive}
              className="h-8 text-xs gap-1"
            >
              <Eye className="w-3.5 h-3.5" />
              Preview Live Form
            </Button>
          )}
          {onPreviewPrint && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onPreviewPrint}
              className="h-8 text-xs gap-1"
            >
              <Printer className="w-3.5 h-3.5" />
              Preview Print Form
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
