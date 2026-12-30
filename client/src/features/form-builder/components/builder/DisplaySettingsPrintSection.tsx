import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { FormField, PrintDisplaySettings } from "../../types/schema";
import { PRINT_DISPLAY_STYLE_OPTIONS } from "../../utils/display-settings";

interface DisplaySettingsPrintSectionProps {
  field: FormField;
  print: PrintDisplaySettings;
  updatePrint: (patch: Partial<PrintDisplaySettings>) => void;
}

export function DisplaySettingsPrintSection({
  field,
  print,
  updatePrint,
}: DisplaySettingsPrintSectionProps) {
  return (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Print Display Style</Label>
            <select
              value={print.displayStyle || ""}
              onChange={(e) =>
                updatePrint({
                  displayStyle: (e.target.value ||
                    undefined) as PrintDisplaySettings["displayStyle"],
                })
              }
              className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
            >
              <option value="">Auto (Default for field)</option>
              {PRINT_DISPLAY_STYLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Print Width</Label>
              <select
                value={print.width || "full"}
                onChange={(e) =>
                  updatePrint({
                    width: e.target.value as PrintDisplaySettings["width"],
                  })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="full">Full (100%)</option>
                <option value="half">Half (50%)</option>
                <option value="third">One-third (33%)</option>
                <option value="quarter">Quarter (25%)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Print Height (px)</Label>
              <Input
                type="number"
                min={20}
                max={400}
                placeholder="Auto"
                value={print.height ?? ""}
                onChange={(e) =>
                  updatePrint({
                    height: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Label Position</Label>
              <select
                value={print.labelPosition || "top"}
                onChange={(e) =>
                  updatePrint({
                    labelPosition: e.target
                      .value as PrintDisplaySettings["labelPosition"],
                  })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="top">Top</option>
                <option value="left">Left</option>
                <option value="hidden">Hidden</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Border Style</Label>
              <select
                value={print.borderStyle || "solid"}
                onChange={(e) =>
                  updatePrint({
                    borderStyle: e.target
                      .value as PrintDisplaySettings["borderStyle"],
                  })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
                <option value="none">None</option>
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
                  onClick={() => updatePrint({ alignment: al })}
                  className={`py-1 rounded-md border text-xs capitalize ${
                    (print.alignment || "left") === al
                      ? "border-blue-500 bg-blue-50 text-blue-700 font-medium"
                      : "border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {al}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Line Spacing (px)</Label>
              <Input
                type="number"
                min={12}
                max={40}
                value={print.lineSpacing ?? 22}
                onChange={(e) =>
                  updatePrint({
                    lineSpacing: Math.max(
                      12,
                      Math.min(40, Number(e.target.value) || 22),
                    ),
                  })
                }
                className="h-8 text-xs"
              />
            </div>
            {(print.displayStyle === "char_boxes" ||
              field.type === "phone" ||
              field.type === "date" ||
              field.type === "dob") && (
              <div className="space-y-1.5">
                <Label className="text-xs">Character Boxes</Label>
                <Input
                  type="number"
                  min={4}
                  max={30}
                  value={print.charBoxes ?? 14}
                  onChange={(e) =>
                    updatePrint({
                      charBoxes: Math.max(
                        4,
                        Math.min(30, Number(e.target.value) || 14),
                      ),
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
            )}
            {(print.displayStyle === "writing_line" ||
              field.type === "textarea" ||
              field.type === "address") && (
              <div className="space-y-1.5">
                <Label className="text-xs">Lines</Label>
                <Input
                  type="number"
                  min={1}
                  max={12}
                  value={print.lines ?? (field.type === "textarea" ? 4 : 1)}
                  onChange={(e) =>
                    updatePrint({
                      lines: Math.max(
                        1,
                        Math.min(12, Number(e.target.value) || 1),
                      ),
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
            )}
          </div>

          {(print.displayStyle === "table_cell" ||
            field.type === "repeater" ||
            field.type === "table") && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Table Rows</Label>
                <Input
                  type="number"
                  min={1}
                  max={15}
                  value={print.tableRows ?? 3}
                  onChange={(e) =>
                    updatePrint({
                      tableRows: Math.max(
                        1,
                        Math.min(15, Number(e.target.value) || 3),
                      ),
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Table Cols</Label>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={print.tableCols ?? 3}
                  onChange={(e) =>
                    updatePrint({
                      tableCols: Math.max(
                        1,
                        Math.min(8, Number(e.target.value) || 3),
                      ),
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>
          )}
        </div>
  );
}
