import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";
import type { FormField } from "@/features/form-builder/types/schema";
import type {
  PrintFieldConfig,
  PrintableFieldStyle,
} from "@/features/form-builder/types/print";
import {
  PRINTABLE_STYLE_OPTIONS,
  getDefaultPrintableStyle,
} from "./printable-styles";

interface PrintDesignerRightPanelProps {
  field: FormField | null;
  config: PrintFieldConfig;
  onUpdateConfig: (fieldId: string, patch: Partial<PrintFieldConfig>) => void;
  onResetField: (fieldId: string) => void;
}

export function PrintDesignerRightPanel({
  field,
  config,
  onUpdateConfig,
  onResetField,
}: PrintDesignerRightPanelProps) {
  if (!field) {
    return (
      <aside className="w-72 bg-white border-l border-gray-200 p-5 flex flex-col items-center justify-center text-center shrink-0">
        <p className="text-sm font-semibold text-gray-700">No Field Selected</p>
        <p className="text-xs text-gray-400 mt-1">
          Click any field on the page preview to customize its printable style,
          lines, boxes, and page breaks.
        </p>
      </aside>
    );
  }

  const styleOptions = PRINTABLE_STYLE_OPTIONS[field.type] || [
    { value: "underline", label: "Single Underline" },
    { value: "box", label: "Rectangle Box" },
    { value: "dotted", label: "Dotted Line" },
  ];

  const currentStyle = config.style || getDefaultPrintableStyle(field.type);

  return (
    <aside className="w-72 bg-white border-l border-gray-200 flex flex-col h-full shrink-0">
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-xs font-bold text-gray-900 truncate">
            {field.label || field.name}
          </p>
          <p className="text-[10px] text-gray-400 uppercase">{field.type}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onResetField(field.id)}
          className="h-7 px-2 text-[11px] text-blue-600"
        >
          Reset
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* Printable Style */}
        <div className="space-y-1.5">
          <Label className="text-xs">Printable Style</Label>
          <select
            value={currentStyle}
            onChange={(e) =>
              onUpdateConfig(field.id, {
                style: e.target.value as PrintableFieldStyle,
              })
            }
            className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
          >
            {styleOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Label Position & Width */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">Label Position</Label>
            <select
              value={config.labelPosition || "top"}
              onChange={(e) =>
                onUpdateConfig(field.id, {
                  labelPosition: e.target.value as "top" | "left" | "hidden",
                })
              }
              className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white mt-1"
            >
              <option value="top">Top</option>
              <option value="left">Left</option>
              <option value="hidden">Hidden</option>
            </select>
          </div>
          <div>
            <Label className="text-xs">Width</Label>
            <select
              value={config.width || "full"}
              onChange={(e) =>
                onUpdateConfig(field.id, {
                  width: e.target.value as any,
                })
              }
              className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white mt-1"
            >
              <option value="full">Full Width</option>
              <option value="half">Half (1/2)</option>
              <option value="third">One Third (1/3)</option>
              <option value="quarter">Quarter (1/4)</option>
            </select>
          </div>
        </div>

        {/* Writing Lines & Height */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100">
          <div>
            <Label className="text-[11px]">Lines</Label>
            <Input
              type="number"
              min={1}
              max={20}
              value={config.lines || 1}
              onChange={(e) =>
                onUpdateConfig(field.id, {
                  lines: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className="h-7 text-xs mt-1"
            />
          </div>
          <div>
            <Label className="text-[11px]">Line Spacing (px)</Label>
            <Input
              type="number"
              min={12}
              max={40}
              value={config.lineSpacing || 22}
              onChange={(e) =>
                onUpdateConfig(field.id, {
                  lineSpacing: Math.max(12, Number(e.target.value) || 22),
                })
              }
              className="h-7 text-xs mt-1"
            />
          </div>
          <div>
            <Label className="text-[11px]">Answer Height (px)</Label>
            <Input
              type="number"
              min={20}
              max={400}
              value={config.height || ""}
              placeholder="Auto"
              onChange={(e) =>
                onUpdateConfig(field.id, {
                  height: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              className="h-7 text-xs mt-1"
            />
          </div>
          <div>
            <Label className="text-[11px]">Answer Space (px)</Label>
            <Input
              type="number"
              min={0}
              max={60}
              value={config.answerSpace ?? 6}
              onChange={(e) =>
                onUpdateConfig(field.id, {
                  answerSpace: Number(e.target.value) || 0,
                })
              }
              className="h-7 text-xs mt-1"
            />
          </div>
        </div>

        {/* Box Dimensions for char_boxes / digit_boxes */}
        {(currentStyle === "char_boxes" ||
          currentStyle === "digit_boxes" ||
          currentStyle === "ddmmyyyy") && (
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100">
            <div>
              <Label className="text-[11px]">Box Width (px)</Label>
              <Input
                type="number"
                min={12}
                max={48}
                value={config.boxWidth || 20}
                onChange={(e) =>
                  onUpdateConfig(field.id, {
                    boxWidth: Number(e.target.value) || 20,
                  })
                }
                className="h-7 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-[11px]">Box Height (px)</Label>
              <Input
                type="number"
                min={14}
                max={48}
                value={config.boxHeight || 24}
                onChange={(e) =>
                  onUpdateConfig(field.id, {
                    boxHeight: Number(e.target.value) || 24,
                  })
                }
                className="h-7 text-xs mt-1"
              />
            </div>
          </div>
        )}

        {/* Table rows/cols for repeater */}
        {field.type === "repeater" && (
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100">
            <div>
              <Label className="text-[11px]">Table Rows</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={config.tableRows || 4}
                onChange={(e) =>
                  onUpdateConfig(field.id, {
                    tableRows: Number(e.target.value) || 4,
                  })
                }
                className="h-7 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-[11px]">Table Columns</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={config.tableCols || 3}
                onChange={(e) =>
                  onUpdateConfig(field.id, {
                    tableCols: Number(e.target.value) || 3,
                  })
                }
                className="h-7 text-xs mt-1"
              />
            </div>
          </div>
        )}

        {/* Border & Typography */}
        <div className="space-y-2 pt-2 border-t border-gray-100">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label className="text-[11px]">Border</Label>
              <select
                value={config.borderStyle || "solid"}
                onChange={(e) =>
                  onUpdateConfig(field.id, {
                    borderStyle: e.target.value as any,
                  })
                }
                className="w-full h-7 rounded border border-gray-200 px-1 text-xs mt-1"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
              </select>
            </div>
            <div>
              <Label className="text-[11px]">Thickness</Label>
              <Input
                type="number"
                min={0.5}
                max={4}
                step={0.5}
                value={config.borderThickness || 1}
                onChange={(e) =>
                  onUpdateConfig(field.id, {
                    borderThickness: Number(e.target.value) || 1,
                  })
                }
                className="h-7 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-[11px]">Radius</Label>
              <Input
                type="number"
                min={0}
                max={16}
                value={config.borderRadius ?? 2}
                onChange={(e) =>
                  onUpdateConfig(field.id, {
                    borderRadius: Number(e.target.value) || 0,
                  })
                }
                className="h-7 text-xs mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[11px]">Font Size (px)</Label>
              <Input
                type="number"
                min={8}
                max={24}
                value={config.fontSize || 11}
                onChange={(e) =>
                  onUpdateConfig(field.id, {
                    fontSize: Number(e.target.value) || 11,
                  })
                }
                className="h-7 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-[11px]">Label Weight</Label>
              <select
                value={config.labelFontWeight || "semibold"}
                onChange={(e) =>
                  onUpdateConfig(field.id, {
                    labelFontWeight: e.target.value as any,
                  })
                }
                className="w-full h-7 rounded border border-gray-200 px-1.5 text-xs mt-1"
              >
                <option value="normal">Normal</option>
                <option value="medium">Medium</option>
                <option value="semibold">Semibold</option>
                <option value="bold">Bold</option>
              </select>
            </div>
          </div>
        </div>

        {/* Toggles & Page Breaks */}
        <div className="space-y-2 pt-2 border-t border-gray-100">
          <label className="flex items-center justify-between cursor-pointer">
            <span>Show Required (*)</span>
            <input
              type="checkbox"
              checked={config.showRequired ?? true}
              onChange={(e) =>
                onUpdateConfig(field.id, { showRequired: e.target.checked })
              }
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Page Break Before</span>
            <input
              type="checkbox"
              checked={!!config.pageBreakBefore}
              onChange={(e) =>
                onUpdateConfig(field.id, { pageBreakBefore: e.target.checked })
              }
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Page Break After</span>
            <input
              type="checkbox"
              checked={!!config.pageBreakAfter}
              onChange={(e) =>
                onUpdateConfig(field.id, { pageBreakAfter: e.target.checked })
              }
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer text-red-600">
            <span>Hide in Print</span>
            <input
              type="checkbox"
              checked={!!config.hideInPrint}
              onChange={(e) =>
                onUpdateConfig(field.id, { hideInPrint: e.target.checked })
              }
            />
          </label>
        </div>
      </div>
    </aside>
  );
}
