import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Button } from "@/shared/components/ui/button";
import type {
  FormField,
  TableColumnConfig,
  TableColumnType,
  TableFieldConfig,
} from "@/features/form-builder/types/schema";

interface TableFieldConfigPanelProps {
  field: FormField;
  onUpdateField: (fieldId: string, updates: Partial<FormField>) => void;
}

const DEFAULT_TABLE_CONFIG: TableFieldConfig = {
  columns: [
    {
      id: "col_1",
      name: "col_1",
      label: "Column 1",
      type: "text",
      width: "50%",
      required: false,
      placeholder: "",
    },
    {
      id: "col_2",
      name: "col_2",
      label: "Column 2",
      type: "text",
      width: "50%",
      required: false,
      placeholder: "",
    },
  ],
  rowMode: "dynamic",
  fixedRows: 3,
  minRows: 1,
  maxRows: 20,
  showHeader: true,
  bordered: true,
  alignment: "left",
  cellPadding: "normal",
  rowHeight: 38,
  addButtonText: "Add Row",
};

export function TableFieldConfigPanel({
  field,
  onUpdateField,
}: TableFieldConfigPanelProps) {
  const cfg: TableFieldConfig = field.tableConfig || DEFAULT_TABLE_CONFIG;
  const columns = cfg.columns || [];

  const updateCfg = (patch: Partial<TableFieldConfig>) => {
    onUpdateField(field.id, {
      tableConfig: { ...cfg, ...patch },
    });
  };

  const updateColumn = (index: number, patch: Partial<TableColumnConfig>) => {
    const next = [...columns];
    next[index] = { ...next[index], ...patch };
    updateCfg({ columns: next });
  };

  const addColumn = () => {
    const idx = columns.length + 1;
    const id = `col_${Date.now().toString(36)}_${idx}`;
    const newCol: TableColumnConfig = {
      id,
      name: id,
      label: `Column ${idx}`,
      type: "text",
      width: "",
      required: false,
      placeholder: "",
    };
    updateCfg({ columns: [...columns, newCol] });
  };

  const removeColumn = (index: number) => {
    if (columns.length <= 1) return;
    updateCfg({ columns: columns.filter((_, i) => i !== index) });
  };

  const moveColumn = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= columns.length) return;
    const next = [...columns];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    updateCfg({ columns: next });
  };

  return (
    <div className="space-y-4 pt-3 border-t border-gray-100">
      {/* Row Configuration */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold text-gray-800">
          Row Mode & Limits
        </Label>
        <div className="grid grid-cols-2 gap-1.5">
          {(["dynamic", "fixed"] as const).map((rm) => (
            <button
              key={rm}
              type="button"
              onClick={() => updateCfg({ rowMode: rm })}
              className={`py-1.5 px-2 rounded-md border text-xs font-medium capitalize ${
                cfg.rowMode === rm
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {rm === "dynamic" ? "Dynamic Rows" : "Fixed Rows"}
            </button>
          ))}
        </div>

        {cfg.rowMode === "fixed" ? (
          <div className="space-y-1">
            <Label className="text-xs">Number of Fixed Rows</Label>
            <Input
              type="number"
              min={1}
              max={50}
              value={cfg.fixedRows ?? 3}
              onChange={(e) =>
                updateCfg({
                  fixedRows: Math.max(
                    1,
                    Math.min(50, Number(e.target.value) || 3),
                  ),
                })
              }
              className="h-8 text-xs"
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Min Rows</Label>
              <Input
                type="number"
                min={0}
                max={20}
                value={cfg.minRows ?? 1}
                onChange={(e) =>
                  updateCfg({
                    minRows: Math.max(
                      0,
                      Math.min(20, Number(e.target.value) || 0),
                    ),
                  })
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Max Rows</Label>
              <Input
                type="number"
                min={1}
                max={100}
                value={cfg.maxRows ?? 20}
                onChange={(e) =>
                  updateCfg({
                    maxRows: Math.max(
                      1,
                      Math.min(100, Number(e.target.value) || 20),
                    ),
                  })
                }
                className="h-8 text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Appearance & Layout */}
      <div className="space-y-2 pt-2 border-t border-gray-100">
        <Label className="text-xs font-semibold text-gray-800">
          Table Appearance
        </Label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.showHeader ?? true}
              onChange={(e) => updateCfg({ showHeader: e.target.checked })}
              className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600"
            />
            Show Header
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.bordered ?? true}
              onChange={(e) => updateCfg({ bordered: e.target.checked })}
              className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600"
            />
            Show Borders
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Cell Padding</Label>
            <select
              value={cfg.cellPadding || "normal"}
              onChange={(e) =>
                updateCfg({
                  cellPadding: e.target.value as TableFieldConfig["cellPadding"],
                })
              }
              className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
            >
              <option value="compact">Compact</option>
              <option value="normal">Normal</option>
              <option value="relaxed">Relaxed</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Row Height (px)</Label>
            <Input
              type="number"
              min={26}
              max={80}
              value={cfg.rowHeight ?? 38}
              onChange={(e) =>
                updateCfg({
                  rowHeight: Math.max(
                    26,
                    Math.min(80, Number(e.target.value) || 38),
                  ),
                })
              }
              className="h-8 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Columns Management */}
      <div className="space-y-2 pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-semibold text-gray-800">
            Columns ({columns.length})
          </Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addColumn}
            className="h-7 px-2 text-xs gap-1"
          >
            <Plus className="w-3 h-3" /> Add Column
          </Button>
        </div>

        <div className="space-y-2.5">
          {columns.map((col, idx) => (
            <div
              key={col.id}
              className="rounded-lg border border-gray-200 bg-gray-50/70 p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-gray-600">
                  Col #{idx + 1}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveColumn(idx, -1)}
                    className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30"
                    title="Move up"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === columns.length - 1}
                    onClick={() => moveColumn(idx, 1)}
                    className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30"
                    title="Move down"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={columns.length <= 1}
                    onClick={() => removeColumn(idx)}
                    className="p-1 text-gray-400 hover:text-red-500 disabled:opacity-30"
                    title="Delete column"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <Input
                  value={col.label}
                  onChange={(e) =>
                    updateColumn(idx, { label: e.target.value })
                  }
                  placeholder="Column Header"
                  className="h-7 text-xs bg-white"
                />
                <select
                  value={col.type}
                  onChange={(e) =>
                    updateColumn(idx, {
                      type: e.target.value as TableColumnType,
                      options:
                        e.target.value === "select" && !col.options?.length
                          ? [
                              { label: "Option 1", value: "Option 1" },
                              { label: "Option 2", value: "Option 2" },
                            ]
                          : col.options,
                    })
                  }
                  className="h-7 rounded-md border border-gray-200 px-1.5 text-xs bg-white"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="email">Email</option>
                  <option value="date">Date</option>
                  <option value="select">Dropdown</option>
                  <option value="checkbox">Checkbox</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-1.5 items-center">
                <Input
                  value={col.width || ""}
                  onChange={(e) =>
                    updateColumn(idx, { width: e.target.value })
                  }
                  placeholder="Width (e.g. 25% or 140px)"
                  className="h-7 text-xs bg-white"
                />
                <label className="flex items-center gap-1.5 text-[11px] text-gray-700 cursor-pointer pl-1">
                  <input
                    type="checkbox"
                    checked={!!col.required}
                    onChange={(e) =>
                      updateColumn(idx, { required: e.target.checked })
                    }
                    className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600"
                  />
                  Required cell
                </label>
              </div>

              {col.type !== "checkbox" && (
                <Input
                  value={col.placeholder || ""}
                  onChange={(e) =>
                    updateColumn(idx, { placeholder: e.target.value })
                  }
                  placeholder="Cell placeholder..."
                  className="h-7 text-xs bg-white"
                />
              )}

              {col.type === "select" && (
                <Input
                  value={(col.options || []).map((o) => o.label).join(", ")}
                  onChange={(e) => {
                    const opts = e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((s) => ({ label: s, value: s }));
                    updateColumn(idx, { options: opts });
                  }}
                  placeholder="Dropdown options (comma separated)"
                  className="h-7 text-xs bg-white"
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
