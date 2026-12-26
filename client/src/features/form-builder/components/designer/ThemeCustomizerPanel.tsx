import { useState } from "react";
import toast from "react-hot-toast";
import {
  Palette,
  Type,
  Layout,
  Sliders,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  Plus,
  Upload,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { PRESET_THEMES, COLOR_PALETTES } from "../../constants/themes";
import { sanitizeCss } from "../../utils/theme-tokens";
import type { FormThemeConfig } from "../../types/theme";
import type { SavedThemeRecord } from "../../services/themes.service";

interface ThemeCustomizerPanelProps {
  theme: FormThemeConfig;
  customThemes: SavedThemeRecord[];
  onApplyTheme: (t: FormThemeConfig) => void;
  onUpdateSection: <K extends keyof FormThemeConfig>(
    key: K,
    updates: FormThemeConfig[K] extends object
      ? Partial<FormThemeConfig[K]>
      : FormThemeConfig[K],
  ) => void;
  onSaveCustomTheme: (name: string) => Promise<void>;
  onDeleteCustomTheme: (id: string) => Promise<void>;
}

type DesignerTab =
  | "themes"
  | "colors"
  | "typography"
  | "layout"
  | "inputs"
  | "branding";

function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-gray-700 truncate">{label}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        <input
          type="color"
          value={value.startsWith("#") ? value.slice(0, 7) : "#2563eb"}
          onChange={(e) => onChange(e.target.value)}
          className="w-7 h-7 rounded border border-gray-200 cursor-pointer p-0.5 bg-white"
        />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-20 h-7 text-[11px] font-mono px-1.5"
        />
      </div>
    </div>
  );
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
];

function ImageUploadInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error("Only PNG, JPG, WEBP, or SVG images are allowed");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be smaller than 2 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <div className="flex gap-1.5">
        <Input
          value={value.startsWith("data:") ? "(Uploaded image)" : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://... or upload"
          className="h-8 text-xs flex-1"
        />
        <label className="inline-flex items-center justify-center px-2.5 h-8 rounded-md border border-gray-200 bg-gray-50 hover:bg-gray-100 cursor-pointer text-xs text-gray-700 shrink-0">
          <Upload className="w-3.5 h-3.5" />
          <input
            type="file"
            accept={ALLOWED_IMAGE_TYPES.join(",")}
            onChange={handleFile}
            className="hidden"
          />
        </label>
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onChange("")}
            className="h-8 w-8 text-red-500"
            title="Clear image"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}

export function ThemeCustomizerPanel({
  theme,
  customThemes,
  onApplyTheme,
  onUpdateSection,
  onSaveCustomTheme,
  onDeleteCustomTheme,
}: ThemeCustomizerPanelProps) {
  const [activeTab, setActiveTab] = useState<DesignerTab>("themes");
  const [newThemeName, setNewThemeName] = useState("");
  const [savingPreset, setSavingPreset] = useState(false);

  const tabs: { id: DesignerTab; label: string; icon: typeof Palette }[] = [
    { id: "themes", label: "Themes", icon: Sparkles },
    { id: "colors", label: "Colors", icon: Palette },
    { id: "typography", label: "Text", icon: Type },
    { id: "layout", label: "Layout", icon: Layout },
    { id: "inputs", label: "Inputs", icon: Sliders },
    { id: "branding", label: "Brand", icon: ImageIcon },
  ];

  const handleSavePreset = async () => {
    if (!newThemeName.trim()) {
      toast.error("Enter a theme name");
      return;
    }
    setSavingPreset(true);
    try {
      await onSaveCustomTheme(newThemeName.trim());
      setNewThemeName("");
    } finally {
      setSavingPreset(false);
    }
  };

  return (
    <aside className="w-80 bg-white border-r border-gray-200 flex flex-col h-full shrink-0">
      {/* Tab Strip */}
      <div className="grid grid-cols-6 border-b border-gray-200 bg-gray-50 p-1 gap-0.5 shrink-0">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-md text-[10px] font-medium transition-colors ${
                active
                  ? "bg-white text-blue-600 shadow-xs"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <Icon className="w-3.5 h-3.5 mb-0.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === "themes" && (
          <div className="space-y-5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2.5">
                Preset Themes
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {PRESET_THEMES.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyTheme(preset)}
                    className={`flex items-center justify-between p-2.5 rounded-lg border text-left transition-all ${
                      theme.name === preset.name
                        ? "border-blue-500 bg-blue-50/40 ring-1 ring-blue-200"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex -space-x-1">
                        <span
                          className="w-4 h-4 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: preset.colors.primary }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: preset.colors.background }}
                        />
                      </div>
                      <span className="text-xs font-medium text-gray-800">
                        {preset.name}
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-400">Apply</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-gray-100 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Save Current as Custom Theme
              </h3>
              <div className="flex gap-1.5">
                <Input
                  value={newThemeName}
                  onChange={(e) => setNewThemeName(e.target.value)}
                  placeholder="My Brand Theme"
                  className="h-8 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSavePreset}
                  disabled={savingPreset}
                  className="h-8 px-2.5 gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Save
                </Button>
              </div>
            </div>

            {customThemes.length > 0 && (
              <div className="pt-3 border-t border-gray-100 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Saved Custom Themes
                </h3>
                <div className="space-y-1.5">
                  {customThemes.map((ct) => (
                    <div
                      key={ct.id}
                      className="flex items-center justify-between p-2 rounded-lg border border-gray-200 hover:bg-gray-50"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onApplyTheme({ ...ct.config, name: ct.name })
                        }
                        className="text-xs font-medium text-gray-800 flex-1 text-left truncate"
                      >
                        {ct.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomTheme(ct.id)}
                        className="p-1 text-gray-400 hover:text-red-600"
                        title="Delete custom theme"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "colors" && (
          <div className="space-y-4">
            <div>
              <Label className="text-xs text-gray-500 mb-2 block">
                Quick Palettes
              </Label>
              <div className="grid grid-cols-3 gap-1.5">
                {COLOR_PALETTES.map((pal) => (
                  <button
                    key={pal.name}
                    type="button"
                    onClick={() => {
                      onUpdateSection("colors", {
                        primary: pal.primary,
                        secondary: pal.secondary,
                        background: pal.bg,
                        buttonBg: pal.primary,
                      });
                      onUpdateSection("button", {
                        bgColor: pal.primary,
                        hoverBgColor: pal.primary,
                      });
                      onUpdateSection("inputs", { focusColor: pal.primary });
                    }}
                    className="p-1.5 rounded border border-gray-200 hover:border-blue-400 text-left"
                  >
                    <div className="flex gap-1 mb-1">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: pal.primary }}
                      />
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: pal.bg }}
                      />
                    </div>
                    <span className="text-[10px] text-gray-700 block truncate">
                      {pal.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-gray-100">
              <ColorInput
                label="Primary"
                value={theme.colors.primary}
                onChange={(v) => onUpdateSection("colors", { primary: v })}
              />
              <ColorInput
                label="Secondary"
                value={theme.colors.secondary}
                onChange={(v) => onUpdateSection("colors", { secondary: v })}
              />
              <ColorInput
                label="Page Background"
                value={theme.colors.background}
                onChange={(v) => onUpdateSection("colors", { background: v })}
              />
              <ColorInput
                label="Form Surface"
                value={theme.colors.surface}
                onChange={(v) => onUpdateSection("colors", { surface: v })}
              />
              <ColorInput
                label="Heading Text"
                value={theme.colors.headingText}
                onChange={(v) => onUpdateSection("colors", { headingText: v })}
              />
              <ColorInput
                label="Body Text"
                value={theme.colors.bodyText}
                onChange={(v) => onUpdateSection("colors", { bodyText: v })}
              />
              <ColorInput
                label="Label Text"
                value={theme.colors.labelText}
                onChange={(v) => onUpdateSection("colors", { labelText: v })}
              />
              <ColorInput
                label="Placeholder"
                value={theme.colors.placeholderText}
                onChange={(v) =>
                  onUpdateSection("colors", { placeholderText: v })
                }
              />
              <ColorInput
                label="Input Background"
                value={theme.colors.inputBg}
                onChange={(v) => onUpdateSection("colors", { inputBg: v })}
              />
              <ColorInput
                label="Input Border"
                value={theme.colors.inputBorder}
                onChange={(v) => {
                  onUpdateSection("colors", { inputBorder: v });
                  onUpdateSection("inputs", { borderColor: v });
                }}
              />
              <ColorInput
                label="Button Background"
                value={theme.button.bgColor}
                onChange={(v) => {
                  onUpdateSection("colors", { buttonBg: v });
                  onUpdateSection("button", { bgColor: v });
                }}
              />
              <ColorInput
                label="Button Text"
                value={theme.button.textColor}
                onChange={(v) => {
                  onUpdateSection("colors", { buttonText: v });
                  onUpdateSection("button", { textColor: v });
                }}
              />
              <ColorInput
                label="Error State"
                value={theme.colors.error}
                onChange={(v) => onUpdateSection("colors", { error: v })}
              />
              <ColorInput
                label="Success State"
                value={theme.colors.success}
                onChange={(v) => onUpdateSection("colors", { success: v })}
              />
            </div>
          </div>
        )}

        {activeTab === "typography" && (
          <div className="space-y-3.5">
            <div className="space-y-1">
              <Label className="text-xs">Font Family</Label>
              <select
                value={theme.typography.fontFamily}
                onChange={(e) =>
                  onUpdateSection("typography", { fontFamily: e.target.value })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="Inter">Inter</option>
                <option value="Roboto">Roboto</option>
                <option value="Poppins">Poppins</option>
                <option value="Lato">Lato</option>
                <option value="Open Sans">Open Sans</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Heading Size (px)</Label>
                <Input
                  type="number"
                  min={16}
                  max={48}
                  value={theme.typography.headingSize}
                  onChange={(e) =>
                    onUpdateSection("typography", {
                      headingSize: Number(e.target.value) || 28,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Body Size (px)</Label>
                <Input
                  type="number"
                  min={12}
                  max={24}
                  value={theme.typography.bodySize}
                  onChange={(e) =>
                    onUpdateSection("typography", {
                      bodySize: Number(e.target.value) || 15,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Label Size (px)</Label>
                <Input
                  type="number"
                  min={11}
                  max={20}
                  value={theme.typography.labelSize}
                  onChange={(e) =>
                    onUpdateSection("typography", {
                      labelSize: Number(e.target.value) || 14,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Input Size (px)</Label>
                <Input
                  type="number"
                  min={12}
                  max={22}
                  value={theme.typography.inputSize}
                  onChange={(e) =>
                    onUpdateSection("typography", {
                      inputSize: Number(e.target.value) || 14,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Font Weight</Label>
                <select
                  value={theme.typography.fontWeight}
                  onChange={(e) =>
                    onUpdateSection("typography", {
                      fontWeight: e.target.value as any,
                    })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value="400">Regular (400)</option>
                  <option value="500">Medium (500)</option>
                  <option value="600">Semibold (600)</option>
                  <option value="700">Bold (700)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Text Align</Label>
                <select
                  value={theme.typography.textAlign}
                  onChange={(e) =>
                    onUpdateSection("typography", {
                      textAlign: e.target.value as any,
                    })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Line Height</Label>
                <Input
                  type="number"
                  step={0.1}
                  min={1}
                  max={2.5}
                  value={theme.typography.lineHeight}
                  onChange={(e) =>
                    onUpdateSection("typography", {
                      lineHeight: Number(e.target.value) || 1.5,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Letter Spacing (px)</Label>
                <Input
                  type="number"
                  step={0.5}
                  min={-2}
                  max={6}
                  value={theme.typography.letterSpacing}
                  onChange={(e) =>
                    onUpdateSection("typography", {
                      letterSpacing: Number(e.target.value) || 0,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === "layout" && (
          <div className="space-y-3.5">
            <div className="space-y-1">
              <Label className="text-xs">Layout Style</Label>
              <select
                value={theme.layout.style}
                onChange={(e) =>
                  onUpdateSection("layout", { style: e.target.value as any })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="classic">Classic</option>
                <option value="card">Card</option>
                <option value="minimal">Minimal</option>
                <option value="full">Full-width</option>
                <option value="centered">Centered</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Form Width</Label>
                <select
                  value={theme.layout.formWidth}
                  onChange={(e) =>
                    onUpdateSection("layout", {
                      formWidth: e.target.value as any,
                    })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value="sm">Small</option>
                  <option value="md">Medium</option>
                  <option value="lg">Large</option>
                  <option value="full">Full</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Default Columns</Label>
                <select
                  value={theme.layout.columns}
                  onChange={(e) =>
                    onUpdateSection("layout", {
                      columns: Number(e.target.value) as 1 | 2,
                    })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value={1}>1 Column</option>
                  <option value={2}>2 Columns</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Content Alignment</Label>
              <select
                value={theme.layout.contentAlign}
                onChange={(e) =>
                  onUpdateSection("layout", {
                    contentAlign: e.target.value as any,
                  })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="center">Centered</option>
                <option value="left">Left</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Field Spacing</Label>
                <select
                  value={theme.layout.fieldSpacing}
                  onChange={(e) =>
                    onUpdateSection("layout", {
                      fieldSpacing: e.target.value as any,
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
                <Label className="text-xs">Section Spacing</Label>
                <select
                  value={theme.layout.sectionSpacing}
                  onChange={(e) =>
                    onUpdateSection("layout", {
                      sectionSpacing: e.target.value as any,
                    })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value="compact">Compact</option>
                  <option value="normal">Normal</option>
                  <option value="relaxed">Relaxed</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {activeTab === "inputs" && (
          <div className="space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Input Styling
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Radius (px)</Label>
                <Input
                  type="number"
                  min={0}
                  max={32}
                  value={theme.inputs.borderRadius}
                  onChange={(e) =>
                    onUpdateSection("inputs", {
                      borderRadius: Number(e.target.value) || 0,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Border Width</Label>
                <Input
                  type="number"
                  min={0}
                  max={6}
                  value={theme.inputs.borderWidth}
                  onChange={(e) =>
                    onUpdateSection("inputs", {
                      borderWidth: Number(e.target.value) || 0,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Padding X (px)</Label>
                <Input
                  type="number"
                  min={4}
                  max={28}
                  value={theme.inputs.paddingX}
                  onChange={(e) =>
                    onUpdateSection("inputs", {
                      paddingX: Number(e.target.value) || 12,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Padding Y (px)</Label>
                <Input
                  type="number"
                  min={4}
                  max={20}
                  value={theme.inputs.paddingY}
                  onChange={(e) =>
                    onUpdateSection("inputs", {
                      paddingY: Number(e.target.value) || 8,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Border Style</Label>
              <select
                value={theme.inputs.borderStyle}
                onChange={(e) =>
                  onUpdateSection("inputs", {
                    borderStyle: e.target.value as any,
                  })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="none">None</option>
              </select>
            </div>

            <ColorInput
              label="Focus Color"
              value={theme.inputs.focusColor}
              onChange={(v) => onUpdateSection("inputs", { focusColor: v })}
            />
            <ColorInput
              label="Hover Border"
              value={theme.inputs.hoverBorderColor}
              onChange={(v) =>
                onUpdateSection("inputs", { hoverBorderColor: v })
              }
            />

            <div className="pt-3 border-t border-gray-100 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Button Designer
              </h4>
              <div className="space-y-1">
                <Label className="text-xs">Button Text</Label>
                <Input
                  value={theme.button.text}
                  onChange={(e) =>
                    onUpdateSection("button", { text: e.target.value })
                  }
                  className="h-8 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Size</Label>
                  <select
                    value={theme.button.size}
                    onChange={(e) =>
                      onUpdateSection("button", { size: e.target.value as any })
                    }
                    className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                  >
                    <option value="sm">Small</option>
                    <option value="md">Medium</option>
                    <option value="lg">Large</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Radius (px)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={32}
                    value={theme.button.borderRadius}
                    onChange={(e) =>
                      onUpdateSection("button", {
                        borderRadius: Number(e.target.value) || 0,
                      })
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Width</Label>
                  <select
                    value={theme.button.width}
                    onChange={(e) =>
                      onUpdateSection("button", {
                        width: e.target.value as any,
                      })
                    }
                    className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                  >
                    <option value="full">Full Width</option>
                    <option value="auto">Auto</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Align</Label>
                  <select
                    value={theme.button.align}
                    onChange={(e) =>
                      onUpdateSection("button", {
                        align: e.target.value as any,
                      })
                    }
                    className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Shadow</Label>
                <select
                  value={theme.button.shadow}
                  onChange={(e) =>
                    onUpdateSection("button", { shadow: e.target.value as any })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value="none">None</option>
                  <option value="sm">Small</option>
                  <option value="md">Medium</option>
                  <option value="lg">Large</option>
                </select>
              </div>
              <ColorInput
                label="Hover Background"
                value={theme.button.hoverBgColor}
                onChange={(v) =>
                  onUpdateSection("button", { hoverBgColor: v })
                }
              />
            </div>
          </div>
        )}

        {activeTab === "branding" && (
          <div className="space-y-3.5">
            <div className="space-y-1">
              <Label className="text-xs">Background Type</Label>
              <select
                value={theme.branding.bgType}
                onChange={(e) =>
                  onUpdateSection("branding", {
                    bgType: e.target.value as any,
                  })
                }
                className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
              >
                <option value="solid">Solid Color</option>
                <option value="gradient">Gradient</option>
                <option value="image">Background Image</option>
              </select>
            </div>

            {theme.branding.bgType === "gradient" && (
              <div className="space-y-1">
                <Label className="text-xs">CSS Gradient</Label>
                <Input
                  value={theme.branding.bgGradient}
                  onChange={(e) =>
                    onUpdateSection("branding", { bgGradient: e.target.value })
                  }
                  className="h-8 text-xs font-mono"
                />
              </div>
            )}

            {theme.branding.bgType === "image" && (
              <>
                <ImageUploadInput
                  label="Background Image"
                  value={theme.branding.bgImage}
                  onChange={(v) =>
                    onUpdateSection("branding", { bgImage: v })
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Position</Label>
                    <select
                      value={theme.branding.bgPosition}
                      onChange={(e) =>
                        onUpdateSection("branding", {
                          bgPosition: e.target.value as any,
                        })
                      }
                      className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                    >
                      <option value="cover">Cover</option>
                      <option value="contain">Contain</option>
                      <option value="center">Center</option>
                      <option value="top">Top</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Overlay Opacity</Label>
                    <Input
                      type="number"
                      step={0.1}
                      min={0}
                      max={0.9}
                      value={theme.branding.overlayOpacity}
                      onChange={(e) =>
                        onUpdateSection("branding", {
                          overlayOpacity: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
                <ColorInput
                  label="Overlay Color"
                  value={theme.branding.overlayColor}
                  onChange={(v) =>
                    onUpdateSection("branding", { overlayColor: v })
                  }
                />
              </>
            )}

            <ImageUploadInput
              label="Company Logo"
              value={theme.branding.logoUrl}
              onChange={(v) => onUpdateSection("branding", { logoUrl: v })}
            />
            <ImageUploadInput
              label="Header Banner Image"
              value={theme.branding.headerImageUrl}
              onChange={(v) =>
                onUpdateSection("branding", { headerImageUrl: v })
              }
            />

            <div className="space-y-1">
              <Label className="text-xs">Company / Organization Name</Label>
              <Input
                value={theme.branding.companyName}
                onChange={(e) =>
                  onUpdateSection("branding", { companyName: e.target.value })
                }
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Footer Text</Label>
              <Input
                value={theme.branding.footerText}
                onChange={(e) =>
                  onUpdateSection("branding", { footerText: e.target.value })
                }
                placeholder="© 2026 Your Company"
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Thank-You Title</Label>
              <Input
                value={theme.branding.thankYouTitle}
                onChange={(e) =>
                  onUpdateSection("branding", { thankYouTitle: e.target.value })
                }
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Thank-You Message</Label>
              <textarea
                value={theme.branding.thankYouMessage}
                onChange={(e) =>
                  onUpdateSection("branding", {
                    thankYouMessage: e.target.value,
                  })
                }
                rows={2}
                className="w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="pt-2 border-t border-gray-100 space-y-1">
              <Label className="text-xs">Custom CSS (Sanitized)</Label>
              <textarea
                value={theme.customCss}
                onChange={(e) =>
                  onUpdateSection("customCss", sanitizeCss(e.target.value))
                }
                rows={4}
                placeholder=".fb-themed-root { ... }"
                className="w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
