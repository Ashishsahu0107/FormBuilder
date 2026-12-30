import { RotateCcw } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Button } from "@/shared/components/ui/button";
import type { FormSchema, FormSettings } from "../../types/schema";

interface PaperHeadingSettingsSectionProps {
  schema: FormSchema;
  onUpdateSettings: (updates: Partial<FormSettings>) => void;
}

export function PaperHeadingSettingsSection({
  schema,
  onUpdateSettings,
}: PaperHeadingSettingsSectionProps) {
  const hs = schema.settings?.headingSettings || {};
  const widthPct = Math.max(30, Math.min(100, hs.widthPct ?? 100));
  const maxOffset = Math.max(0, 100 - widthPct);
  const offsetX = Math.max(0, Math.min(maxOffset, hs.offsetX ?? 0));

  const updateHeading = (
    patch: Partial<NonNullable<FormSettings["headingSettings"]>>,
  ) => {
    const merged = { ...hs, ...patch };
    const nextWidth = Math.max(30, Math.min(100, merged.widthPct ?? 100));
    const nextMaxOffset = Math.max(0, 100 - nextWidth);
    const nextOffset = Math.max(
      0,
      Math.min(nextMaxOffset, merged.offsetX ?? 0),
    );
    onUpdateSettings({
      headingSettings: {
        ...merged,
        widthPct: nextWidth,
        offsetX: nextOffset,
      },
    });
  };

  return (
    <div className="pt-2 border-t border-gray-100 space-y-2.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-semibold text-gray-800">
          Paper Heading Design
        </Label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() =>
            onUpdateSettings({
              headingSettings: {
                subtitle: hs.subtitle,
                organization: hs.organization,
                alignment: "left",
                fontSize: 22,
                fontWeight: "700",
                spacing: "normal",
                widthPct: 100,
                offsetX: 0,
                marginTop: 0,
                marginBottom: 0,
                borderStyle: "solid",
                borderRadius: 12,
                showAccentBar: true,
              },
            })
          }
          className="h-6 px-2 text-[11px] text-gray-500 gap-1"
          title="Reset heading styling"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Subtitle (optional)</Label>
        <Input
          value={hs.subtitle || ""}
          onChange={(e) => updateHeading({ subtitle: e.target.value })}
          placeholder="e.g. Application Form 2026"
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Organization (optional)</Label>
        <Input
          value={hs.organization || ""}
          onChange={(e) => updateHeading({ organization: e.target.value })}
          placeholder="e.g. Acme Corp"
          className="h-8 text-xs"
        />
      </div>

      {/* Text Alignment */}
      <div className="space-y-1">
        <Label className="text-xs">Text Alignment</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {(["left", "center", "right"] as const).map((al) => (
            <button
              key={al}
              type="button"
              onClick={() => updateHeading({ alignment: al })}
              className={`py-1 rounded border text-xs capitalize ${
                (hs.alignment || "left") === al
                  ? "border-blue-500 bg-blue-50 text-blue-700 font-medium"
                  : "border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {al}
            </button>
          ))}
        </div>
      </div>

      {/* Font Size & Weight */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Font Size (px)</Label>
          <Input
            type="number"
            min={14}
            max={48}
            value={hs.fontSize ?? 22}
            onChange={(e) =>
              updateHeading({
                fontSize: Math.max(
                  14,
                  Math.min(48, Number(e.target.value) || 22),
                ),
              })
            }
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Font Weight</Label>
          <select
            value={hs.fontWeight || "700"}
            onChange={(e) =>
              updateHeading({
                fontWeight: e.target.value as "400" | "500" | "600" | "700",
              })
            }
            className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
          >
            <option value="400">Regular</option>
            <option value="500">Medium</option>
            <option value="600">Semibold</option>
            <option value="700">Bold</option>
          </select>
        </div>
      </div>

      {/* Colors */}
      <div className="grid grid-cols-3 gap-2">
        <label className="space-y-1 text-[11px] text-gray-600">
          <span>Title</span>
          <input
            type="color"
            value={hs.textColor || "#111827"}
            onChange={(e) => updateHeading({ textColor: e.target.value })}
            className="w-full h-8 rounded border border-gray-200 p-0.5 bg-white cursor-pointer"
          />
        </label>
        <label className="space-y-1 text-[11px] text-gray-600">
          <span>Background</span>
          <input
            type="color"
            value={hs.backgroundColor || "#ffffff"}
            onChange={(e) =>
              updateHeading({ backgroundColor: e.target.value })
            }
            className="w-full h-8 rounded border border-gray-200 p-0.5 bg-white cursor-pointer"
          />
        </label>
        <label className="space-y-1 text-[11px] text-gray-600">
          <span>Accent</span>
          <input
            type="color"
            value={hs.accentColor || "#2563eb"}
            onChange={(e) => updateHeading({ accentColor: e.target.value })}
            className="w-full h-8 rounded border border-gray-200 p-0.5 bg-white cursor-pointer"
          />
        </label>
      </div>

      <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
        <input
          type="checkbox"
          checked={hs.showAccentBar !== false}
          onChange={(e) => updateHeading({ showAccentBar: e.target.checked })}
          className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600"
        />
        Show top accent bar
      </label>

      {/* Border & Radius */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Border Style</Label>
          <select
            value={hs.borderStyle || "solid"}
            onChange={(e) =>
              updateHeading({
                borderStyle: e.target.value as "solid" | "dashed" | "none",
              })
            }
            className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
          >
            <option value="solid">Solid</option>
            <option value="dashed">Dashed</option>
            <option value="none">None</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Corner Radius (px)</Label>
          <Input
            type="number"
            min={0}
            max={24}
            value={hs.borderRadius ?? 12}
            onChange={(e) =>
              updateHeading({
                borderRadius: Math.max(
                  0,
                  Math.min(24, Number(e.target.value) || 0),
                ),
              })
            }
            className="h-8 text-xs"
          />
        </div>
      </div>

      {/* Spacing & Logo Size */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Inner Padding</Label>
          <select
            value={hs.spacing || "normal"}
            onChange={(e) =>
              updateHeading({
                spacing: e.target.value as "compact" | "normal" | "relaxed",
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
          <Label className="text-xs">Logo Height (px)</Label>
          <Input
            type="number"
            min={24}
            max={96}
            value={hs.logoSize ?? 40}
            onChange={(e) =>
              updateHeading({
                logoSize: Math.max(
                  24,
                  Math.min(96, Number(e.target.value) || 40),
                ),
              })
            }
            className="h-8 text-xs"
          />
        </div>
      </div>

      {/* Adjust Width & Position Strictly Inside Paper */}
      <div className="pt-2 border-t border-gray-100 space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Width inside paper</Label>
          <span className="text-[11px] font-medium text-gray-500">
            {widthPct}%
          </span>
        </div>
        <input
          type="range"
          min={30}
          max={100}
          value={widthPct}
          onChange={(e) => updateHeading({ widthPct: Number(e.target.value) })}
          className="w-full accent-blue-600"
        />

        {maxOffset > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Horizontal Position</Label>
              <span className="text-[11px] font-medium text-gray-500">
                {offsetX}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={maxOffset}
              value={offsetX}
              onChange={(e) =>
                updateHeading({ offsetX: Number(e.target.value) })
              }
              className="w-full accent-blue-600"
            />
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => updateHeading({ offsetX: 0 })}
                className="py-0.5 rounded border border-gray-200 text-[11px] hover:bg-gray-50"
              >
                Left
              </button>
              <button
                type="button"
                onClick={() =>
                  updateHeading({ offsetX: Math.round(maxOffset / 2) })
                }
                className="py-0.5 rounded border border-gray-200 text-[11px] hover:bg-gray-50"
              >
                Center
              </button>
              <button
                type="button"
                onClick={() => updateHeading({ offsetX: maxOffset })}
                className="py-0.5 rounded border border-gray-200 text-[11px] hover:bg-gray-50"
              >
                Right
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="space-y-1">
            <Label className="text-xs">Top Offset (px)</Label>
            <Input
              type="number"
              min={0}
              max={60}
              value={hs.marginTop ?? 0}
              onChange={(e) =>
                updateHeading({
                  marginTop: Math.max(
                    0,
                    Math.min(60, Number(e.target.value) || 0),
                  ),
                })
              }
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Bottom Gap (px)</Label>
            <Input
              type="number"
              min={0}
              max={60}
              value={hs.marginBottom ?? 0}
              onChange={(e) =>
                updateHeading({
                  marginBottom: Math.max(
                    0,
                    Math.min(60, Number(e.target.value) || 0),
                  ),
                })
              }
              className="h-8 text-xs"
            />
          </div>
        </div>
        <p className="text-[10px] text-gray-400">
          Position and width are locked inside the printable paper margins.
        </p>
      </div>
    </div>
  );
}
