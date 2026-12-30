import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import toast from "react-hot-toast";
import {
  Plus,
  SlidersHorizontal,
  X,
  Monitor,
  Smartphone,
  RotateCcw,
} from "lucide-react";
import { useFormBuilder } from "../../hooks/useFormBuilder";
import { printService } from "@/features/form-builder/api/print.service";
import { templatesService } from "@/features/templates/api/templates.service";
import { useFieldGroups } from "@/features/field-groups/hooks/useFieldGroups";
import { getFieldDefinition } from "@/features/form-builder/utils/field-registry";
import { BuilderHeader } from "./BuilderHeader";
import { FieldLibrary } from "./FieldLibrary";
import { FormCanvas } from "./FormCanvas";
import { PropertiesPanel } from "./PropertiesPanel";
import { LogicBuilderModal } from "@/features/form-builder/logic/LogicBuilderModal";
import { MultiStepManagerModal } from "./MultiStepManagerModal";
import { AutomationsModal } from "@/features/automation/components/AutomationsModal";
import { FormRenderer } from "../FormRenderer";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import type {
  FieldType,
  FormField,
  FormSchema,
  FormStatus,
} from "@/features/form-builder/types/schema";

interface FormBuilderProps {
  formId: string;
  formTitle: string;
  formStatus: FormStatus;
  initialSchema: any;
  formRecord?: any;
  userRole?: string;
  isWorkflowLoading?: boolean;
  onSave: (schema: FormSchema) => Promise<void>;
  onBack: () => void;
  onPreview: () => void;
  onDesign?: () => void;
  onOpenApproval?: () => void;
  onWorkflowAction?: (
    action: "submit" | "approve" | "publish" | "activate" | "deactivate",
  ) => void;
}

export function FormBuilder({
  formId,
  formTitle,
  formStatus,
  initialSchema,
  formRecord,
  userRole,
  isWorkflowLoading,
  onSave,
  onBack,
  onDesign,
  onOpenApproval,
  onWorkflowAction,
}: FormBuilderProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const builder = useFormBuilder(initialSchema, formTitle, onSave);
  const { createGroup, isCreating: isCreatingGroup } = useFieldGroups();
  const [panelMode, setPanelMode] = useState<"element" | "settings">("element");
  const [activeDragLabel, setActiveDragLabel] = useState<string | null>(null);
  const [mobileDrawer, setMobileDrawer] = useState<
    "library" | "properties" | null
  >(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">(
    "desktop",
  );
  const [previewResetKey, setPreviewResetKey] = useState(0);
  const [logicOpen, setLogicOpen] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [automationsOpen, setAutomationsOpen] = useState(false);

  const [selectedFieldIds, setSelectedFieldIds] = useState<string[]>([]);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [tplTitle, setTplTitle] = useState("");
  const [tplCategory, setTplCategory] = useState("Business");
  const [tplDesc, setTplDesc] = useState("");
  const [tplIsPublic, setTplIsPublic] = useState(false);
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);

  const [saveGroupFields, setSaveGroupFields] = useState<FormField[] | null>(
    null,
  );
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        builder
          .saveNow(undefined, true)
          .then(() => toast.success("Form saved"))
          .catch(() => toast.error("Failed to save form"));
        return;
      }

      if (isInput) return;

      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "z" &&
        !e.shiftKey
      ) {
        e.preventDefault();
        builder.undo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" ||
          (e.key.toLowerCase() === "z" && e.shiftKey))
      ) {
        e.preventDefault();
        builder.redo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "c" &&
        builder.selectedFieldId
      ) {
        e.preventDefault();
        if (builder.copyField(builder.selectedFieldId)) {
          toast.success("Field copied");
        }
      } else if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "v" &&
        builder.hasCopiedField
      ) {
        e.preventDefault();
        builder.pasteField();
      } else if (e.key === "Delete" && builder.selectedFieldId) {
        e.preventDefault();
        builder.deleteField(builder.selectedFieldId);
      } else if (e.key === "Escape") {
        builder.setSelectedFieldId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [builder]);

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current;
    if (data?.source === "library") {
      const def = getFieldDefinition(data.fieldType as FieldType);
      setActiveDragLabel(def?.label || "Field");
    } else if (data?.source === "canvas") {
      setActiveDragLabel(data.field?.label || "Field");
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragLabel(null);
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current;
    if (activeData?.source === "library") {
      const fieldType = activeData.fieldType as FieldType;
      const overId = String(over.id);

      if (fieldType === "section") {
        builder.addSection("New Section");
        setPanelMode("element");
        return;
      }

      const overSection = builder.schema.sections.find((s) => s.id === overId);
      if (overSection) {
        builder.addField(fieldType, overSection.id);
      } else {
        for (const sec of builder.schema.sections) {
          const idx = sec.fields.findIndex((f) => f.id === overId);
          if (idx !== -1) {
            builder.addField(fieldType, sec.id, idx);
            break;
          }
        }
      }
      setPanelMode("element");
      return;
    }

    if (activeData?.source === "canvas") {
      builder.moveField(String(active.id), String(over.id));
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      <BuilderHeader
        title={builder.schema.title}
        status={formStatus}
        isDirty={builder.isDirty}
        isSaving={builder.isSaving}
        saveStatus={builder.saveStatus}
        lastSavedAt={builder.lastSavedAt}
        canUndo={builder.canUndo}
        canRedo={builder.canRedo}
        isWorkflowLoading={isWorkflowLoading}
        userRole={userRole}
        onTitleChange={(title) => builder.updateFormMeta({ title })}
        onBack={onBack}
        onUndo={builder.undo}
        onRedo={builder.redo}
        onPreview={() => setPreviewOpen(true)}
        onDesign={onDesign}
        onOpenPrintDesigner={(query = "") =>
          navigate(`/forms/${formId}/print-designer${query}`)
        }
        onExportBlankPdf={async () => {
          try {
            await printService.exportPdf(
              formId,
              { mode: "blank" },
              `${formRecord?.slug || "form"}-blank.pdf`,
            );
            toast.success("Blank PDF downloaded");
          } catch {
            toast.error("Failed to export PDF");
          }
        }}
        onOpenLogic={() => setLogicOpen(true)}
        onOpenPages={() => setPagesOpen(true)}
        onOpenAutomations={() => navigate(`/forms/${formId}/automations`)}
        onSaveAsTemplate={() => {
          setTplTitle(builder.schema.title || formTitle || "");
          setTplDesc(builder.schema.description || "");
          setSaveTemplateOpen(true);
        }}
        onSave={() =>
          builder
            .saveNow(undefined, true)
            .then(() => toast.success("Form saved"))
            .catch(() => toast.error("Failed to save form"))
        }
        onOpenSettings={() => {
          setPanelMode("settings");
          setMobileDrawer("properties");
        }}
        onOpenApproval={onOpenApproval}
        onWorkflowAction={async (action) => {
          const totalFields = builder.schema.sections.reduce(
            (sum, s) => sum + (s.fields?.length || 0),
            0,
          );
          if (
            (action === "publish" || action === "submit") &&
            totalFields === 0
          ) {
            toast.error(
              "Cannot publish an empty form. Add at least one field first.",
            );
            return;
          }
          if (builder.isDirty) {
            try {
              await builder.saveNow();
            } catch {
              return;
            }
          }
          onWorkflowAction?.(action);
        }}
      />

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          {/* Desktop Left Toolbox */}
          <div className="hidden md:flex">
            <FieldLibrary
              onAddField={(type) => {
                builder.addField(type);
                setPanelMode("element");
              }}
              onInsertFieldGroup={(fields, name) => {
                builder.insertFields(fields);
                toast.success(
                  name ? `Inserted "${name}"` : "Field group inserted",
                );
                setPanelMode("element");
              }}
            />
          </div>

          {/* Center Form Canvas */}
          <FormCanvas
            schema={builder.schema}
            selectedFieldId={builder.selectedFieldId}
            selectedFieldIds={selectedFieldIds}
            selectedSectionId={builder.selectedSectionId}
            hasCopiedField={builder.hasCopiedField}
            onSelectSection={(secId) => {
              builder.setSelectedSectionId(secId);
              setPanelMode("element");
            }}
            onSelectHeading={() => {
              setPanelMode("settings");
              setMobileDrawer("properties");
            }}
            onSelectField={(fieldId, secId) => {
              builder.setSelectedFieldId(fieldId);
              if (secId) builder.setSelectedSectionId(secId);
              setPanelMode("element");
            }}
            onToggleMultiSelectField={(fieldId) => {
              setSelectedFieldIds((prev) =>
                prev.includes(fieldId)
                  ? prev.filter((id) => id !== fieldId)
                  : [...prev, fieldId],
              );
            }}
            onClearMultiSelect={() => setSelectedFieldIds([])}
            onSaveAsFieldGroup={(fields) => {
              setGroupName("");
              setGroupDesc("");
              setSaveGroupFields(fields);
            }}
            onAddSection={() => builder.addSection()}
            onDeleteSection={builder.deleteSection}
            onDuplicateField={builder.duplicateField}
            onCopyField={(id) => {
              builder.copyField(id);
              toast.success("Field copied");
            }}
            onPasteField={(secId) => builder.pasteField(secId)}
            onDeleteField={builder.deleteField}
            onMoveFieldOffset={builder.moveFieldByOffset}
            onUpdateField={builder.updateField}
            onUpdateSection={builder.updateSection}
            onReorderSections={builder.reorderSections}
            onUpdateSettings={builder.updateSettings}
          />

          {/* Desktop Right Properties */}
          <div className="hidden lg:flex">
            <PropertiesPanel
              schema={builder.schema}
              selectedField={builder.selectedField}
              selectedSection={builder.selectedSection}
              activeMode={panelMode}
              onModeChange={setPanelMode}
              onUpdateField={builder.updateField}
              onDuplicateField={builder.duplicateField}
              onDeleteField={builder.deleteField}
              onUpdateSection={builder.updateSection}
              onUpdateFormMeta={builder.updateFormMeta}
              onUpdateSettings={builder.updateSettings}
              onPreviewLive={() => setPreviewOpen(true)}
              onPreviewPrint={() => navigate(`/forms/${formId}/print`)}
            />
          </div>

          {/* Mobile Drawer Overlay */}
          {mobileDrawer && (
            <div className="fixed inset-0 z-40 lg:hidden flex">
              <div
                className="fixed inset-0 bg-black/40"
                onClick={() => setMobileDrawer(null)}
              />
              <div className="relative z-10 h-full bg-white shadow-2xl flex flex-col">
                <div className="p-2 border-b flex justify-end">
                  <button
                    type="button"
                    onClick={() => setMobileDrawer(null)}
                    className="p-1 text-gray-500 hover:text-gray-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {mobileDrawer === "library" ? (
                  <FieldLibrary
                    onAddField={(type) => {
                      builder.addField(type);
                      setPanelMode("element");
                      setMobileDrawer(null);
                    }}
                    onInsertFieldGroup={(fields, name) => {
                      builder.insertFields(fields);
                      toast.success(
                        name ? `Inserted "${name}"` : "Field group inserted",
                      );
                      setPanelMode("element");
                      setMobileDrawer(null);
                    }}
                  />
                ) : (
                  <PropertiesPanel
                    schema={builder.schema}
                    selectedField={builder.selectedField}
                    selectedSection={builder.selectedSection}
                    activeMode={panelMode}
                    onModeChange={setPanelMode}
                    onUpdateField={builder.updateField}
                    onDuplicateField={builder.duplicateField}
                    onDeleteField={builder.deleteField}
                    onUpdateSection={builder.updateSection}
                    onUpdateFormMeta={builder.updateFormMeta}
                    onUpdateSettings={builder.updateSettings}
                    onPreviewLive={() => {
                      setMobileDrawer(null);
                      setPreviewOpen(true);
                    }}
                    onPreviewPrint={() => {
                      setMobileDrawer(null);
                      navigate(`/forms/${formId}/print`);
                    }}
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mobile Bottom Bar */}
        <div className="lg:hidden bg-white border-t border-gray-200 px-4 py-2 flex items-center justify-around gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMobileDrawer("library")}
            className="flex-1 gap-1.5 md:hidden"
          >
            <Plus className="w-4 h-4" /> Add Field
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMobileDrawer("properties")}
            className="flex-1 gap-1.5"
          >
            <SlidersHorizontal className="w-4 h-4" /> Properties
          </Button>
        </div>

        <DragOverlay>
          {activeDragLabel ? (
            <div className="bg-white border-2 border-blue-500 rounded-lg px-4 py-2.5 shadow-xl text-xs font-semibold text-blue-700">
              {activeDragLabel}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Live Preview Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-5xl h-[88vh] flex flex-col p-0 overflow-hidden bg-gray-100">
          <DialogHeader className="px-5 py-3 bg-white border-b border-gray-200 flex flex-row items-center justify-between shrink-0">
            <DialogTitle className="text-sm font-semibold text-gray-900">
              Live Form Preview
            </DialogTitle>
            <div className="flex items-center gap-2 pr-6">
              <button
                type="button"
                onClick={() => setPreviewDevice("desktop")}
                className={`p-1.5 rounded ${
                  previewDevice === "desktop"
                    ? "bg-blue-50 text-blue-600"
                    : "text-gray-500 hover:bg-gray-100"
                }`}
                title="Desktop view"
              >
                <Monitor className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice("mobile")}
                className={`p-1.5 rounded ${
                  previewDevice === "mobile"
                    ? "bg-blue-50 text-blue-600"
                    : "text-gray-500 hover:bg-gray-100"
                }`}
                title="Mobile view"
              >
                <Smartphone className="w-4 h-4" />
              </button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewResetKey((k) => k + 1)}
                className="h-7 text-xs gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </Button>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6 flex justify-center">
            <div
              className={`w-full ${
                previewDevice === "mobile" ? "max-w-[390px]" : "max-w-3xl"
              } bg-white rounded-xl shadow-md p-6 sm:p-8 h-fit transition-all`}
            >
              <FormRenderer
                key={previewResetKey}
                schema={builder.schema}
                mode="preview"
                onSubmit={async () => {
                  toast.success("Preview validation passed!");
                }}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <LogicBuilderModal
        open={logicOpen}
        onOpenChange={setLogicOpen}
        schema={builder.schema}
        onUpdateLogic={builder.updateLogic}
      />

      <MultiStepManagerModal
        open={pagesOpen}
        onOpenChange={setPagesOpen}
        sections={builder.schema.sections}
        isMultiStep={!!builder.schema.settings?.isMultiStep}
        onToggleMultiStep={(enabled) =>
          builder.updateSettings({ isMultiStep: enabled })
        }
        onAddSection={builder.addSection}
        onUpdateSection={builder.updateSection}
        onDeleteSection={builder.deleteSection}
        onReorderSections={builder.reorderSections}
      />

      <AutomationsModal
        open={automationsOpen}
        onOpenChange={setAutomationsOpen}
        formId={formId}
        fields={builder.schema.sections.flatMap((s) => s.fields)}
        initialForm={formRecord}
      />

      {/* Save Form as Template Modal */}
      <Dialog open={saveTemplateOpen} onOpenChange={setSaveTemplateOpen}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Save Form as Template</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!tplTitle.trim()) return;
              setIsSavingTemplate(true);
              try {
                await templatesService.create({
                  title: tplTitle.trim(),
                  category: tplCategory,
                  description: tplDesc.trim() || undefined,
                  isCustom: true,
                  isPublic: tplIsPublic,
                  schema: JSON.parse(JSON.stringify(builder.schema)),
                });
                queryClient.invalidateQueries({ queryKey: ["templates-page"] });
                toast.success("Form saved as template");
                setSaveTemplateOpen(false);
              } catch (err: any) {
                toast.error(
                  err?.response?.data?.message || "Failed to save template",
                );
              } finally {
                setIsSavingTemplate(false);
              }
            }}
            className="space-y-4"
          >
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                Template Title
              </label>
              <Input
                value={tplTitle}
                onChange={(e) => setTplTitle(e.target.value)}
                placeholder="e.g. Employee Onboarding Form"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                Category
              </label>
              <select
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value)}
                className="w-full h-9 rounded-md border border-gray-200 px-3 text-sm bg-white"
              >
                {[
                  "Business",
                  "Education",
                  "HR",
                  "Events",
                  "Marketing",
                  "Healthcare",
                  "Personal",
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                Description
              </label>
              <textarea
                value={tplDesc}
                onChange={(e) => setTplDesc(e.target.value)}
                rows={3}
                placeholder="Describe what this template is for..."
                className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={tplIsPublic}
                onChange={(e) => setTplIsPublic(e.target.checked)}
                className="rounded border-gray-300 text-blue-600"
              />
              Make template public to all workspace members
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSaveTemplateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSavingTemplate}>
                {isSavingTemplate ? "Saving..." : "Save Template"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Save Selected Fields as Reusable Field Group Modal */}
      <Dialog
        open={!!saveGroupFields}
        onOpenChange={(o) => !o && setSaveGroupFields(null)}
      >
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Save as Reusable Field Group</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!saveGroupFields || !groupName.trim()) return;
              await createGroup({
                name: groupName.trim(),
                description: groupDesc.trim() || undefined,
                fields: JSON.parse(JSON.stringify(saveGroupFields)),
              });
              setSaveGroupFields(null);
              setSelectedFieldIds([]);
            }}
            className="space-y-4"
          >
            <p className="text-xs text-gray-500">
              Saving {saveGroupFields?.length || 0} selected{" "}
              {saveGroupFields?.length === 1 ? "field" : "fields"} with all
              coordinates, validation, and display settings.
            </p>
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                Group Name
              </label>
              <Input
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Contact Information Block"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                Description
              </label>
              <textarea
                value={groupDesc}
                onChange={(e) => setGroupDesc(e.target.value)}
                rows={3}
                placeholder="Optional description..."
                className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSaveGroupFields(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isCreatingGroup}>
                {isCreatingGroup ? "Saving..." : "Save Group"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
