import { useState } from "react";
import { Plus, Trash2, Settings2, ShieldCheck, Sliders, Layout } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Button } from "@/shared/components/ui/button";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/shared/components/ui/tabs";
import { DisplaySettingsPanel } from "./DisplaySettingsPanel";
import { TableFieldConfigPanel } from "./TableFieldConfigPanel";
import { detectCircularCalculations } from "@/features/form-builder/logic/calculation";
import type {
  FormField,
  FormSection,
  FormSchema,
  FormSettings,
  ValidationRule,
} from "@/features/form-builder/types/schema";

interface PropertiesPanelProps {
  schema: FormSchema;
  selectedField: FormField | null;
  selectedSection: FormSection | null;
  activeMode: "element" | "settings";
  onModeChange: (mode: "element" | "settings") => void;
  onUpdateField: (fieldId: string, updates: Partial<FormField>) => void;
  onDuplicateField?: (fieldId: string) => void;
  onDeleteField?: (fieldId: string) => void;
  onUpdateSection: (sectionId: string, updates: Partial<FormSection>) => void;
  onUpdateFormMeta: (
    updates: Partial<Pick<FormSchema, "title" | "description">>,
  ) => void;
  onUpdateSettings: (updates: Partial<FormSettings>) => void;
  onPreviewLive?: () => void;
  onPreviewPrint?: () => void;
}

const OPTION_FIELD_TYPES = new Set([
  "select",
  "multiselect",
  "radio",
  "checkbox",
]);

export function PropertiesPanel({
  schema,
  selectedField,
  selectedSection,
  activeMode,
  onModeChange,
  onUpdateField,
  onDuplicateField,
  onDeleteField,
  onUpdateSection,
  onUpdateFormMeta,
  onUpdateSettings,
  onPreviewLive,
  onPreviewPrint,
}: PropertiesPanelProps) {
  const [fieldTabState, setFieldTabState] = useState<{
    fieldId?: string;
    tab: string;
  }>({ tab: "general" });
  const fieldTab =
    fieldTabState.fieldId === selectedField?.id ? fieldTabState.tab : "general";
  const setFieldTab = (tab: string) =>
    setFieldTabState({ fieldId: selectedField?.id, tab });

  const getRuleValue = (type: ValidationRule["type"]) => {
    return selectedField?.validation?.find((r) => r.type === type)?.value;
  };

  const setRuleValue = (
    type: ValidationRule["type"],
    value: unknown,
    message?: string,
  ) => {
    if (!selectedField) return;
    const existing = selectedField.validation || [];
    const filtered = existing.filter((r) => r.type !== type);
    if (value !== "" && value !== undefined && value !== null) {
      filtered.push({ type, value, message });
    }
    onUpdateField(selectedField.id, { validation: filtered });
  };

  return (
    <aside className="w-72 lg:w-80 bg-white border-l border-gray-200 flex flex-col h-full shrink-0">
      {/* Top Mode Switcher */}
      <div className="p-2 border-b border-gray-100 flex gap-1 bg-gray-50/70">
        <button
          type="button"
          onClick={() => onModeChange("element")}
          className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium transition-colors ${
            activeMode === "element"
              ? "bg-white text-gray-900 shadow-xs border border-gray-200"
              : "text-gray-500 hover:text-gray-800"
          }`}
        >
          {selectedField ? "Field Properties" : "Page Properties"}
        </button>
        <button
          type="button"
          onClick={() => onModeChange("settings")}
          className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium transition-colors ${
            activeMode === "settings"
              ? "bg-white text-gray-900 shadow-xs border border-gray-200"
              : "text-gray-500 hover:text-gray-800"
          }`}
        >
          Form Settings
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {activeMode === "settings" ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Form Title</Label>
              <Input
                value={schema.title}
                onChange={(e) => onUpdateFormMeta({ title: e.target.value })}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Form Description</Label>
              <textarea
                value={schema.description || ""}
                onChange={(e) =>
                  onUpdateFormMeta({ description: e.target.value })
                }
                rows={3}
                className="w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Describe what this form is for..."
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Submit Button Text</Label>
              <Input
                value={schema.settings?.submitButtonText || "Submit"}
                onChange={(e) =>
                  onUpdateSettings({ submitButtonText: e.target.value })
                }
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Success Message</Label>
              <textarea
                value={schema.settings?.successMessage || ""}
                onChange={(e) =>
                  onUpdateSettings({ successMessage: e.target.value })
                }
                rows={3}
                className="w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Redirect URL (optional)</Label>
              <Input
                value={schema.settings?.redirectUrl || ""}
                onChange={(e) =>
                  onUpdateSettings({ redirectUrl: e.target.value })
                }
                placeholder="https://example.com/thank-you"
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Form Logo URL (optional)</Label>
              <Input
                value={schema.settings?.logoUrl || ""}
                onChange={(e) => onUpdateSettings({ logoUrl: e.target.value })}
                placeholder="https://example.com/logo.png"
                className="h-8 text-xs"
              />
            </div>

            {/* Paper Heading Styling */}
            <div className="pt-2 border-t border-gray-100 space-y-2.5">
              <Label className="text-xs font-semibold text-gray-800">
                Paper Heading
              </Label>
              <div className="space-y-1.5">
                <Label className="text-xs">Subtitle (optional)</Label>
                <Input
                  value={schema.settings?.headingSettings?.subtitle || ""}
                  onChange={(e) =>
                    onUpdateSettings({
                      headingSettings: {
                        ...schema.settings?.headingSettings,
                        subtitle: e.target.value,
                      },
                    })
                  }
                  placeholder="e.g. Application Form 2026"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Organization (optional)</Label>
                <Input
                  value={schema.settings?.headingSettings?.organization || ""}
                  onChange={(e) =>
                    onUpdateSettings({
                      headingSettings: {
                        ...schema.settings?.headingSettings,
                        organization: e.target.value,
                      },
                    })
                  }
                  placeholder="e.g. Acme Corp"
                  className="h-8 text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(["left", "center", "right"] as const).map((al) => (
                  <button
                    key={al}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        headingSettings: {
                          ...schema.settings?.headingSettings,
                          alignment: al,
                        },
                      })
                    }
                    className={`py-1 rounded border text-xs capitalize ${
                      (schema.settings?.headingSettings?.alignment || "left") ===
                      al
                        ? "border-blue-500 bg-blue-50 text-blue-700 font-medium"
                        : "border-gray-200 text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {al}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Font Size (px)</Label>
                  <Input
                    type="number"
                    min={16}
                    max={40}
                    value={schema.settings?.headingSettings?.fontSize ?? 22}
                    onChange={(e) =>
                      onUpdateSettings({
                        headingSettings: {
                          ...schema.settings?.headingSettings,
                          fontSize: Math.max(
                            16,
                            Math.min(40, Number(e.target.value) || 22),
                          ),
                        },
                      })
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Spacing</Label>
                  <select
                    value={
                      schema.settings?.headingSettings?.spacing || "normal"
                    }
                    onChange={(e) =>
                      onUpdateSettings({
                        headingSettings: {
                          ...schema.settings?.headingSettings,
                          spacing: e.target.value as
                            | "compact"
                            | "normal"
                            | "relaxed",
                        },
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

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Language</Label>
                <select
                  value={schema.settings?.language || "en"}
                  onChange={(e) =>
                    onUpdateSettings({ language: e.target.value })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                  <option value="hi">Hindi</option>
                  <option value="ar">Arabic</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Form Width</Label>
                <select
                  value={schema.settings?.formWidth || "md"}
                  onChange={(e) =>
                    onUpdateSettings({ formWidth: e.target.value as any })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value="sm">Compact</option>
                  <option value="md">Medium</option>
                  <option value="lg">Wide</option>
                  <option value="full">Full Width</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Layout</Label>
                <select
                  value={schema.settings?.formLayout || "default"}
                  onChange={(e) =>
                    onUpdateSettings({ formLayout: e.target.value as any })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value="default">Default</option>
                  <option value="compact">Compact</option>
                  <option value="card">Card</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Theme</Label>
                <select
                  value={schema.settings?.theme || "default"}
                  onChange={(e) =>
                    onUpdateSettings({ theme: e.target.value as any })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value="default">Default Blue</option>
                  <option value="minimal">Minimal</option>
                  <option value="modern">Modern Indigo</option>
                  <option value="corporate">Corporate Slate</option>
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between pt-2 border-t border-gray-100 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-gray-800">
                  Allow Multiple Responses
                </div>
                <div className="text-[11px] text-gray-400">
                  Allow users to submit more than once
                </div>
              </div>
              <input
                type="checkbox"
                checked={schema.settings?.allowMultipleResponses ?? true}
                onChange={(e) =>
                  onUpdateSettings({
                    allowMultipleResponses: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-gray-300 text-blue-600"
              />
            </label>

            <label className="flex items-center justify-between pt-2 border-t border-gray-100 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-gray-800">
                  Multi-Step Wizard
                </div>
                <div className="text-[11px] text-gray-400">
                  Show each section as a separate step
                </div>
              </div>
              <input
                type="checkbox"
                checked={!!schema.settings?.isMultiStep}
                onChange={(e) =>
                  onUpdateSettings({ isMultiStep: e.target.checked })
                }
                className="h-4 w-4 rounded border-gray-300 text-blue-600"
              />
            </label>
          </div>
        ) : selectedField ? (
          <Tabs value={fieldTab} onValueChange={setFieldTab}>
            <TabsList className="w-full grid grid-cols-4 mb-4 h-8">
              <TabsTrigger value="general" className="text-[11px] gap-1 px-1">
                <Sliders className="w-3 h-3" /> General
              </TabsTrigger>
              <TabsTrigger value="display" className="text-[11px] gap-1 px-1">
                <Layout className="w-3 h-3" /> Display
              </TabsTrigger>
              <TabsTrigger value="validation" className="text-[11px] gap-1 px-1">
                <ShieldCheck className="w-3 h-3" /> Rules
              </TabsTrigger>
              <TabsTrigger value="advanced" className="text-[11px] gap-1 px-1">
                <Settings2 className="w-3 h-3" /> More
              </TabsTrigger>
            </TabsList>

            <TabsContent value="display" className="mt-0">
              <DisplaySettingsPanel
                field={selectedField}
                onUpdateField={onUpdateField}
                onPreviewLive={onPreviewLive}
                onPreviewPrint={onPreviewPrint}
              />
              {selectedField.type === "table" && (
                <TableFieldConfigPanel
                  field={selectedField}
                  onUpdateField={onUpdateField}
                />
              )}
            </TabsContent>

            <TabsContent value="general" className="space-y-3.5 mt-0">
              <div className="space-y-1.5">
                <Label className="text-xs">Label</Label>
                <Input
                  value={selectedField.label}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, { label: e.target.value })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Field Name (Key)</Label>
                <Input
                  value={selectedField.name}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      name: e.target.value.replace(/\s+/g, "_"),
                    })
                  }
                  className="h-8 text-xs font-mono"
                />
              </div>

              {!["heading", "paragraph", "divider", "spacer"].includes(
                selectedField.type,
              ) && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Placeholder</Label>
                  <Input
                    value={selectedField.placeholder || ""}
                    onChange={(e) =>
                      onUpdateField(selectedField.id, {
                        placeholder: e.target.value,
                      })
                    }
                    className="h-8 text-xs"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs">Help Text / Description</Label>
                <Input
                  value={selectedField.description || ""}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      description: e.target.value,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <label className="flex items-center justify-between py-2 border-y border-gray-100 cursor-pointer">
                <span className="text-xs font-medium text-gray-800">
                  Required Field
                </span>
                <input
                  type="checkbox"
                  checked={!!selectedField.required}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      required: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-gray-300 text-blue-600"
                />
              </label>

              {/* Column Width */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Width in Grid</Label>
                  {(selectedField.layout?.customWidth ||
                    selectedField.layout?.minHeight ||
                    selectedField.layout?.colSpan) && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateField(selectedField.id, {
                          layout: {
                            ...selectedField.layout,
                            colSpan: undefined,
                            customWidth: undefined,
                            minHeight: undefined,
                          },
                        })
                      }
                      className="text-[11px] text-blue-600 hover:underline"
                    >
                      Reset size
                    </button>
                  )}
                </div>
                <select
                  value={selectedField.layout?.width || "full"}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      layout: {
                        ...selectedField.layout,
                        width: e.target.value as any,
                        colSpan: undefined,
                        customWidth: undefined,
                      },
                    })
                  }
                  className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                >
                  <option value="full">Full Width</option>
                  <option value="half">Half (1/2)</option>
                  <option value="third">One Third (1/3)</option>
                  <option value="quarter">Quarter (1/4)</option>
                </select>
                {(selectedField.layout?.customWidth ||
                  selectedField.layout?.minHeight ||
                  selectedField.layout?.colSpan) && (
                  <p className="text-[10px] text-gray-400">
                    {selectedField.layout?.colSpan
                      ? `Span: ${selectedField.layout.colSpan} cols`
                      : selectedField.layout?.customWidth
                        ? `Width: ${selectedField.layout.customWidth}%`
                        : ""}
                    {selectedField.layout?.minHeight
                      ? `${selectedField.layout?.colSpan || selectedField.layout?.customWidth ? " • " : ""}Min height: ${selectedField.layout.minHeight}px`
                      : ""}
                  </p>
                )}
              </div>

              {/* Options Editor */}
              {OPTION_FIELD_TYPES.has(selectedField.type) && (
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Options</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const opts = selectedField.options || [];
                        const nextIdx = opts.length + 1;
                        onUpdateField(selectedField.id, {
                          options: [
                            ...opts,
                            {
                              label: `Option ${nextIdx}`,
                              value: `option_${nextIdx}`,
                            },
                          ],
                        });
                      }}
                      className="h-6 px-2 text-xs text-blue-600"
                    >
                      <Plus className="w-3 h-3 mr-1" /> Add
                    </Button>
                  </div>
                  <div className="space-y-1.5">
                    {(selectedField.options || []).map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <Input
                          value={opt.label}
                          onChange={(e) => {
                            const next = [...(selectedField.options || [])];
                            next[idx] = {
                              ...next[idx],
                              label: e.target.value,
                              value: e.target.value
                                .toLowerCase()
                                .replace(/\s+/g, "_"),
                            };
                            onUpdateField(selectedField.id, { options: next });
                          }}
                          className="h-7 text-xs flex-1"
                          placeholder="Label"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = (selectedField.options || []).filter(
                              (_, i) => i !== idx,
                            );
                            onUpdateField(selectedField.id, { options: next });
                          }}
                          className="p-1 text-gray-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {selectedField.type === "table" && (
                <TableFieldConfigPanel
                  field={selectedField}
                  onUpdateField={onUpdateField}
                />
              )}
            </TabsContent>

            <TabsContent value="validation" className="space-y-3.5 mt-0">
              {["text", "textarea", "password", "url"].includes(
                selectedField.type,
              ) && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Min Length</Label>
                      <Input
                        type="number"
                        value={(getRuleValue("minLength") as number) ?? ""}
                        onChange={(e) =>
                          setRuleValue(
                            "minLength",
                            e.target.value ? Number(e.target.value) : "",
                          )
                        }
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Max Length</Label>
                      <Input
                        type="number"
                        value={(getRuleValue("maxLength") as number) ?? ""}
                        onChange={(e) =>
                          setRuleValue(
                            "maxLength",
                            e.target.value ? Number(e.target.value) : "",
                          )
                        }
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Regex Pattern</Label>
                    <Input
                      value={(getRuleValue("pattern") as string) ?? ""}
                      onChange={(e) =>
                        setRuleValue("pattern", e.target.value || "")
                      }
                      placeholder="e.g. ^[A-Za-z]+$"
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                </>
              )}

              {["number", "slider", "rating"].includes(selectedField.type) && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Minimum</Label>
                    <Input
                      type="number"
                      value={(getRuleValue("min") as number) ?? ""}
                      onChange={(e) =>
                        setRuleValue(
                          "min",
                          e.target.value ? Number(e.target.value) : "",
                        )
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Maximum</Label>
                    <Input
                      type="number"
                      value={(getRuleValue("max") as number) ?? ""}
                      onChange={(e) =>
                        setRuleValue(
                          "max",
                          e.target.value ? Number(e.target.value) : "",
                        )
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              )}

              {![
                "text",
                "textarea",
                "password",
                "url",
                "number",
                "slider",
                "rating",
                "file",
                "image",
              ].includes(selectedField.type) && (
                <p className="text-xs text-gray-400 py-2">
                  Use the Required toggle in General to enforce this field.
                </p>
              )}

              {(selectedField.type === "file" ||
                selectedField.type === "image") && (
                <>
                  <div className="space-y-1">
                    <Label className="text-xs">Max File Size (MB)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={50}
                      value={(selectedField.config?.maxSizeMB as number) ?? 5}
                      onChange={(e) =>
                        onUpdateField(selectedField.id, {
                          config: {
                            ...selectedField.config,
                            maxSizeMB: Number(e.target.value) || 5,
                          },
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">
                      Accepted Types (comma-separated)
                    </Label>
                    <Input
                      value={(
                        (selectedField.config?.acceptedTypes as string[]) || []
                      ).join(", ")}
                      onChange={(e) =>
                        onUpdateField(selectedField.id, {
                          config: {
                            ...selectedField.config,
                            acceptedTypes: e.target.value
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          },
                        })
                      }
                      placeholder=".pdf, .jpg, .png"
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1 pt-2 border-t border-gray-100">
                <Label className="text-xs">Custom Error Message</Label>
                <Input
                  value={(selectedField.config?.customError as string) || ""}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      config: {
                        ...selectedField.config,
                        customError: e.target.value,
                      },
                    })
                  }
                  placeholder="Shown when validation fails"
                  className="h-8 text-xs"
                />
              </div>
              {selectedField.type === "table" && (
                <TableFieldConfigPanel
                  field={selectedField}
                  onUpdateField={onUpdateField}
                />
              )}
            </TabsContent>

            <TabsContent value="advanced" className="space-y-3.5 mt-0">
              <div className="space-y-1.5">
                <Label className="text-xs">Default Value</Label>
                <Input
                  value={String(selectedField.defaultValue ?? "")}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      defaultValue: e.target.value,
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>

              <label className="flex items-center justify-between py-1.5 cursor-pointer">
                <span className="text-xs font-medium text-gray-800">
                  Disabled (Read-only)
                </span>
                <input
                  type="checkbox"
                  checked={!!selectedField.disabled}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      disabled: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-gray-300 text-blue-600"
                />
              </label>

              <label className="flex items-center justify-between py-1.5 cursor-pointer">
                <span className="text-xs font-medium text-gray-800">
                  Hidden by Default
                </span>
                <input
                  type="checkbox"
                  checked={!!selectedField.hidden}
                  onChange={(e) =>
                    onUpdateField(selectedField.id, {
                      hidden: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-gray-300 text-blue-600"
                />
              </label>

              {selectedField.type === "radio" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Options Layout</Label>
                  <select
                    value={
                      (selectedField.config?.layout as string) || "vertical"
                    }
                    onChange={(e) =>
                      onUpdateField(selectedField.id, {
                        config: {
                          ...selectedField.config,
                          layout: e.target.value,
                        },
                      })
                    }
                    className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                  >
                    <option value="vertical">Vertical</option>
                    <option value="horizontal">Horizontal</option>
                  </select>
                </div>
              )}

              {selectedField.type === "textarea" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Rows</Label>
                  <Input
                    type="number"
                    min={2}
                    max={12}
                    value={(selectedField.config?.rows as number) || 4}
                    onChange={(e) =>
                      onUpdateField(selectedField.id, {
                        config: {
                          ...selectedField.config,
                          rows: Number(e.target.value) || 4,
                        },
                      })
                    }
                    className="h-8 text-xs"
                  />
                </div>
              )}

              {selectedField.type === "calculation" && (
                <div className="space-y-3 pt-2 border-t border-gray-100">
                  <div className="space-y-1.5">
                    <Label className="text-xs">
                      Formula (use field names or IDs)
                    </Label>
                    <Input
                      value={(selectedField.config?.formula as string) || ""}
                      onChange={(e) => {
                        const formula = e.target.value;
                        const allCalc: Record<string, string> = {};
                        schema.sections
                          .flatMap((s) => s.fields)
                          .filter((f) => f.type === "calculation")
                          .forEach((f) => {
                            allCalc[f.id] =
                              f.id === selectedField.id
                                ? formula
                                : String(f.config?.formula || "");
                          });
                        if (detectCircularCalculations(allCalc)) {
                          return;
                        }
                        onUpdateField(selectedField.id, {
                          config: {
                            ...selectedField.config,
                            formula,
                          },
                        });
                      }}
                      placeholder="e.g. price * quantity + tax"
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Currency Formatting</Label>
                    <select
                      value={(selectedField.config?.currency as string) || ""}
                      onChange={(e) =>
                        onUpdateField(selectedField.id, {
                          config: {
                            ...selectedField.config,
                            currency: e.target.value || undefined,
                          },
                        })
                      }
                      className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                    >
                      <option value="">Plain Number</option>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="INR">INR (₹)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </div>
                </div>
              )}

              {selectedField.type === "select" && (
                <div className="space-y-3 pt-2 border-t border-gray-100">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs font-medium text-gray-800">
                      Searchable Dropdown
                    </span>
                    <input
                      type="checkbox"
                      checked={!!selectedField.searchable}
                      onChange={(e) =>
                        onUpdateField(selectedField.id, {
                          searchable: e.target.checked,
                        })
                      }
                    />
                  </label>
                  <div className="space-y-1">
                    <Label className="text-xs">Dynamic Data Source</Label>
                    <select
                      value={selectedField.dataSource?.type || "static"}
                      onChange={(e) =>
                        onUpdateField(selectedField.id, {
                          dataSource: {
                            ...selectedField.dataSource,
                            type: e.target.value as any,
                          },
                        })
                      }
                      className="w-full h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
                    >
                      <option value="static">Static / Cascading</option>
                      <option value="api">External API Endpoint</option>
                    </select>
                  </div>
                  {selectedField.dataSource?.type === "api" && (
                    <div className="space-y-2">
                      <Input
                        value={selectedField.dataSource?.endpoint || ""}
                        onChange={(e) =>
                          onUpdateField(selectedField.id, {
                            dataSource: {
                              ...selectedField.dataSource,
                              type: "api",
                              endpoint: e.target.value,
                            },
                          })
                        }
                        placeholder="https://api.example.com/options"
                        className="h-8 text-xs font-mono"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <Input
                          value={selectedField.dataSource?.valueKey || ""}
                          onChange={(e) =>
                            onUpdateField(selectedField.id, {
                              dataSource: {
                                ...selectedField.dataSource,
                                type: "api",
                                valueKey: e.target.value,
                              },
                            })
                          }
                          placeholder="valueKey (id)"
                          className="h-7 text-xs"
                        />
                        <Input
                          value={selectedField.dataSource?.labelKey || ""}
                          onChange={(e) =>
                            onUpdateField(selectedField.id, {
                              dataSource: {
                                ...selectedField.dataSource,
                                type: "api",
                                labelKey: e.target.value,
                              },
                            })
                          }
                          placeholder="labelKey (name)"
                          className="h-7 text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {(selectedField.type === "image_block" ||
                selectedField.type === "video") && (
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {selectedField.type === "video"
                      ? "Embed Video URL"
                      : "Image URL"}
                  </Label>
                  <Input
                    value={(selectedField.config?.url as string) || ""}
                    onChange={(e) =>
                      onUpdateField(selectedField.id, {
                        config: {
                          ...selectedField.config,
                          url: e.target.value,
                        },
                      })
                    }
                    placeholder="https://..."
                    className="h-8 text-xs"
                  />
                </div>
              )}

              {selectedField.type === "slider" && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Min Value</Label>
                    <Input
                      type="number"
                      value={Number(selectedField.config?.min ?? 1)}
                      onChange={(e) =>
                        onUpdateField(selectedField.id, {
                          config: {
                            ...selectedField.config,
                            min: Number(e.target.value),
                          },
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Max Value</Label>
                    <Input
                      type="number"
                      value={Number(selectedField.config?.max ?? 10)}
                      onChange={(e) =>
                        onUpdateField(selectedField.id, {
                          config: {
                            ...selectedField.config,
                            max: Number(e.target.value),
                          },
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              )}

              {(onDuplicateField || onDeleteField) && (
                <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
                  {onDuplicateField && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onDuplicateField(selectedField.id)}
                      className="flex-1 text-xs"
                    >
                      Duplicate
                    </Button>
                  )}
                  {onDeleteField && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onDeleteField(selectedField.id)}
                      className="flex-1 text-xs text-red-600 border-red-200 hover:bg-red-50"
                    >
                      Delete
                    </Button>
                  )}
                </div>
              )}
              {selectedField.type === "table" && (
                <TableFieldConfigPanel
                  field={selectedField}
                  onUpdateField={onUpdateField}
                />
              )}
            </TabsContent>
          </Tabs>
        ) : selectedSection ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Page Title</Label>
              <Input
                value={selectedSection.title || ""}
                onChange={(e) =>
                  onUpdateSection(selectedSection.id, { title: e.target.value })
                }
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Page Description</Label>
              <textarea
                value={selectedSection.description || ""}
                onChange={(e) =>
                  onUpdateSection(selectedSection.id, {
                    description: e.target.value,
                  })
                }
                rows={3}
                className="w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        ) : (
          <div className="text-center py-12 text-xs text-gray-400">
            Select a field or paper on the canvas to edit its properties.
          </div>
        )}
      </div>
    </aside>
  );
}
