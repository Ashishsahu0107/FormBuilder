import { useState, useCallback, useEffect, useRef } from "react";
import { nanoid } from "nanoid";
import type {
  FormSchema,
  FormSection,
  FormField,
  FormSettings,
  FieldType,
  LogicRule,
} from "../types/schema";
import { createFieldFromType } from "@/features/form-builder/utils/field-registry";

const MAX_HISTORY = 50;

export type SaveStatus = "idle" | "saving" | "saved" | "error";

function normalizeSchema(raw: any, fallbackTitle: string): FormSchema {
  const sections: FormSection[] =
    Array.isArray(raw?.sections) && raw.sections.length > 0
      ? raw.sections
      : [
          {
            id: `sec_${nanoid(8)}`,
            title: "General Information",
            columns: 1,
            fields: [],
          },
        ];

  return {
    id: raw?.id || `form_${nanoid(8)}`,
    version: raw?.version || 1,
    title: raw?.title || fallbackTitle || "Untitled Form",
    description: raw?.description || "",
    settings: {
      submitButtonText: "Submit",
      successMessage: "Thank you for your submission!",
      formWidth: "md",
      formLayout: "default",
      theme: "default",
      language: "en",
      isMultiStep: false,
      allowMultipleResponses: true,
      ...(raw?.settings || {}),
    },
    sections,
    logic: Array.isArray(raw?.logic) ? raw.logic : [],
  };
}

export function useFormBuilder(
  initialRawSchema: any,
  formTitle: string,
  onSave?: (schema: FormSchema) => Promise<void>,
) {
  const [schema, setSchema] = useState<FormSchema>(() =>
    normalizeSchema(initialRawSchema, formTitle),
  );
  const [history, setHistory] = useState<FormSchema[]>(() => [
    normalizeSchema(initialRawSchema, formTitle),
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    () => normalizeSchema(initialRawSchema, formTitle).sections[0]?.id || null,
  );
  const [copiedField, setCopiedField] = useState<FormField | null>(null);

  const [isDirty, setIsDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const lastSavedJsonRef = useRef<string>(
    JSON.stringify(normalizeSchema(initialRawSchema, formTitle)),
  );
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingInFlightRef = useRef(false);
  const queuedSchemaRef = useRef<FormSchema | null>(null);
  const latestSchemaRef = useRef<FormSchema>(schema);
  const isDirtyRef = useRef(isDirty);

  useEffect(() => {
    latestSchemaRef.current = schema;
    isDirtyRef.current = isDirty;
  }, [schema, isDirty]);

  const commitSchema = useCallback(
    (updater: (prev: FormSchema) => FormSchema) => {
      setSchema((prev) => {
        const next = updater(prev);
        setHistory((hist) => {
          const sliced = hist.slice(0, historyIndex + 1);
          const updated = [...sliced, next].slice(-MAX_HISTORY);
          setHistoryIndex(updated.length - 1);
          return updated;
        });
        setIsDirty(true);
        return next;
      });
    },
    [historyIndex],
  );

  const saveNow = useCallback(
    async (schemaToSave?: FormSchema, force = false) => {
      if (!onSave) return;
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      const target = schemaToSave || latestSchemaRef.current;
      const serialized = JSON.stringify(target);
      if (!force && serialized === lastSavedJsonRef.current) {
        setIsDirty(false);
        return;
      }

      // Single-flight guard: coalesce concurrent edits into one trailing save
      if (isSavingInFlightRef.current) {
        queuedSchemaRef.current = target;
        return;
      }

      isSavingInFlightRef.current = true;
      setSaveStatus("saving");
      try {
        let nextTarget: FormSchema | null = target;
        let nextSerialized = serialized;
        while (nextTarget) {
          await onSave(nextTarget);
          lastSavedJsonRef.current = nextSerialized;
          const queued = queuedSchemaRef.current;
          queuedSchemaRef.current = null;
          if (queued) {
            const queuedSerialized = JSON.stringify(queued);
            if (queuedSerialized !== lastSavedJsonRef.current) {
              nextTarget = queued;
              nextSerialized = queuedSerialized;
              continue;
            }
          }
          nextTarget = null;
        }
        setIsDirty(false);
        setSaveStatus("saved");
        setLastSavedAt(new Date());
      } catch (err) {
        setSaveStatus("error");
        throw err;
      } finally {
        isSavingInFlightRef.current = false;
      }
    },
    [onSave],
  );

  // Debounced autosave (1200ms)
  useEffect(() => {
    if (!isDirty || !onSave) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      saveNow(schema).catch(() => {
        // Error state tracked in saveStatus
      });
    }, 1200);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [isDirty, schema, onSave, saveNow]);

  // Flush pending dirty changes on tab hide or unmount
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "hidden" &&
        isDirtyRef.current &&
        onSave
      ) {
        saveNow(latestSchemaRef.current).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (isDirtyRef.current && onSave) {
        saveNow(latestSchemaRef.current).catch(() => {});
      }
    };
  }, [onSave, saveNow]);

  // Warn on page unload if unsaved changes exist
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty || saveStatus === "saving") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, saveStatus]);

  const undo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setSchema(history[nextIdx]);
    setIsDirty(true);
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setSchema(history[nextIdx]);
    setIsDirty(true);
  }, [history, historyIndex]);

  const updateFormMeta = useCallback(
    (updates: Partial<Pick<FormSchema, "title" | "description">>) => {
      commitSchema((prev) => ({ ...prev, ...updates }));
    },
    [commitSchema],
  );

  const updateSettings = useCallback(
    (updates: Partial<FormSettings>) => {
      commitSchema((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...updates },
      }));
    },
    [commitSchema],
  );

  const updateLogic = useCallback(
    (logic: LogicRule[]) => {
      commitSchema((prev) => ({ ...prev, logic }));
    },
    [commitSchema],
  );

  const reorderSections = useCallback(
    (sections: FormSection[]) => {
      commitSchema((prev) => ({ ...prev, sections }));
    },
    [commitSchema],
  );

  const addSection = useCallback(
    (title = "New Section") => {
      const newSec: FormSection = {
        id: `sec_${nanoid(8)}`,
        title,
        columns: 1,
        fields: [],
      };
      commitSchema((prev) => ({
        ...prev,
        sections: [...prev.sections, newSec],
      }));
      setSelectedSectionId(newSec.id);
      setSelectedFieldId(null);
      return newSec.id;
    },
    [commitSchema],
  );

  const updateSection = useCallback(
    (sectionId: string, updates: Partial<FormSection>) => {
      commitSchema((prev) => ({
        ...prev,
        sections: prev.sections.map((s) =>
          s.id === sectionId ? { ...s, ...updates } : s,
        ),
      }));
    },
    [commitSchema],
  );

  const deleteSection = useCallback(
    (sectionId: string) => {
      let nextSelected: string | null = null;
      commitSchema((prev) => {
        if (prev.sections.length <= 1) return prev;
        const remaining = prev.sections.filter((s) => s.id !== sectionId);
        nextSelected = remaining[0]?.id || null;
        return {
          ...prev,
          sections: remaining,
        };
      });
      if (selectedSectionId === sectionId) {
        setSelectedSectionId(nextSelected);
        setSelectedFieldId(null);
      }
    },
    [commitSchema, selectedSectionId],
  );

  const addField = useCallback(
    (type: FieldType, sectionId?: string, index?: number) => {
      if (type === "section") {
        addSection("New Section");
        return null;
      }

      let createdField: FormField | null = null;
      commitSchema((prev) => {
        const existingIds = new Set(
          prev.sections.flatMap((s) => s.fields.map((f) => f.id)),
        );
        const newField = createFieldFromType(type, existingIds);
        createdField = newField;
        const targetSectionId =
          sectionId || selectedSectionId || prev.sections[0]?.id;

        return {
          ...prev,
          sections: prev.sections.map((sec) => {
            if (sec.id !== targetSectionId) return sec;
            const nextFields = [...sec.fields];
            if (typeof index === "number" && index >= 0) {
              nextFields.splice(index, 0, newField);
            } else {
              nextFields.push(newField);
            }
            return { ...sec, fields: nextFields };
          }),
        };
      });

      if (createdField) {
        setSelectedFieldId((createdField as FormField).id);
      }
      return createdField;
    },
    [commitSchema, selectedSectionId, addSection],
  );

  const updateField = useCallback(
    (fieldId: string, updates: Partial<FormField>) => {
      commitSchema((prev) => ({
        ...prev,
        sections: prev.sections.map((sec) => ({
          ...sec,
          fields: sec.fields.map((f) =>
            f.id === fieldId ? { ...f, ...updates } : f,
          ),
        })),
      }));
    },
    [commitSchema],
  );

  const deleteField = useCallback(
    (fieldId: string) => {
      commitSchema((prev) => ({
        ...prev,
        sections: prev.sections.map((sec) => ({
          ...sec,
          fields: sec.fields.filter((f) => f.id !== fieldId),
        })),
      }));
      if (selectedFieldId === fieldId) setSelectedFieldId(null);
    },
    [commitSchema, selectedFieldId],
  );

  const duplicateField = useCallback(
    (fieldId: string) => {
      let createdId: string | null = null;
      commitSchema((prev) => {
        const existingIds = new Set(
          prev.sections.flatMap((s) => s.fields.map((f) => f.id)),
        );
        return {
          ...prev,
          sections: prev.sections.map((sec) => {
            const idx = sec.fields.findIndex((f) => f.id === fieldId);
            if (idx === -1) return sec;
            const orig = sec.fields[idx];
            let newId = `field_${nanoid(8)}`;
            while (existingIds.has(newId)) newId = `field_${nanoid(8)}`;
            const clone: FormField = {
              ...orig,
              id: newId,
              name: `${orig.name}_copy_${nanoid(3)}`,
              label: `${orig.label} (Copy)`,
              options: orig.options?.map((o) => ({ ...o })),
              validation: orig.validation?.map((v) => ({ ...v })),
              config: orig.config ? { ...orig.config } : undefined,
              layout: orig.layout ? { ...orig.layout } : undefined,
            };
            createdId = clone.id;
            const nextFields = [...sec.fields];
            nextFields.splice(idx + 1, 0, clone);
            return { ...sec, fields: nextFields };
          }),
        };
      });
      if (createdId) setSelectedFieldId(createdId);
    },
    [commitSchema],
  );

  const copyField = useCallback(
    (fieldId: string) => {
      for (const sec of schema.sections) {
        const found = sec.fields.find((f) => f.id === fieldId);
        if (found) {
          setCopiedField(found);
          return true;
        }
      }
      return false;
    },
    [schema.sections],
  );

  const pasteField = useCallback(
    (sectionId?: string) => {
      if (!copiedField) return;
      let pastedId: string | null = null;
      commitSchema((prev) => {
        const existingIds = new Set(
          prev.sections.flatMap((s) => s.fields.map((f) => f.id)),
        );
        let newId = `field_${nanoid(8)}`;
        while (existingIds.has(newId)) newId = `field_${nanoid(8)}`;
        const clone: FormField = {
          ...copiedField,
          id: newId,
          name: `${copiedField.name}_paste_${nanoid(3)}`,
          options: copiedField.options?.map((o) => ({ ...o })),
          validation: copiedField.validation?.map((v) => ({ ...v })),
          config: copiedField.config ? { ...copiedField.config } : undefined,
          layout: copiedField.layout ? { ...copiedField.layout } : undefined,
        };
        pastedId = clone.id;
        const targetSecId =
          sectionId || selectedSectionId || prev.sections[0]?.id;
        return {
          ...prev,
          sections: prev.sections.map((sec) =>
            sec.id === targetSecId
              ? { ...sec, fields: [...sec.fields, clone] }
              : sec,
          ),
        };
      });
      if (pastedId) setSelectedFieldId(pastedId);
    },
    [copiedField, commitSchema, selectedSectionId],
  );

  const moveFieldByOffset = useCallback(
    (fieldId: string, direction: "up" | "down") => {
      commitSchema((prev) => ({
        ...prev,
        sections: prev.sections.map((sec) => {
          const idx = sec.fields.findIndex((f) => f.id === fieldId);
          if (idx === -1) return sec;
          const targetIdx = direction === "up" ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= sec.fields.length) return sec;
          const nextFields = [...sec.fields];
          const [moved] = nextFields.splice(idx, 1);
          nextFields.splice(targetIdx, 0, moved);
          return { ...sec, fields: nextFields };
        }),
      }));
    },
    [commitSchema],
  );

  const moveField = useCallback(
    (activeId: string, overId: string) => {
      if (activeId === overId) return;
      commitSchema((prev) => {
        let sourceSecIdx = -1;
        let sourceFieldIdx = -1;
        let targetSecIdx = -1;
        let targetFieldIdx = -1;

        prev.sections.forEach((sec, sIdx) => {
          const fIdx = sec.fields.findIndex((f) => f.id === activeId);
          if (fIdx !== -1) {
            sourceSecIdx = sIdx;
            sourceFieldIdx = fIdx;
          }
          if (sec.id === overId) {
            targetSecIdx = sIdx;
            targetFieldIdx = sec.fields.length;
          } else {
            const oIdx = sec.fields.findIndex((f) => f.id === overId);
            if (oIdx !== -1) {
              targetSecIdx = sIdx;
              targetFieldIdx = oIdx;
            }
          }
        });

        if (sourceSecIdx === -1 || targetSecIdx === -1) return prev;

        const nextSections = prev.sections.map((s) => ({
          ...s,
          fields: [...s.fields],
        }));
        const [moved] = nextSections[sourceSecIdx].fields.splice(
          sourceFieldIdx,
          1,
        );
        nextSections[targetSecIdx].fields.splice(targetFieldIdx, 0, moved);

        return { ...prev, sections: nextSections };
      });
    },
    [commitSchema],
  );

  const selectedField =
    schema.sections
      .flatMap((s) => s.fields)
      .find((f) => f.id === selectedFieldId) || null;

  const selectedSection =
    schema.sections.find((s) => s.id === selectedSectionId) || null;

  return {
    schema,
    selectedField,
    selectedSection,
    selectedFieldId,
    selectedSectionId,
    setSelectedFieldId,
    setSelectedSectionId,
    isDirty,
    isSaving: saveStatus === "saving",
    saveStatus,
    lastSavedAt,
    canUndo: historyIndex > 0,
    canRedo: historyIndex < history.length - 1,
    hasCopiedField: !!copiedField,
    undo,
    redo,
    saveNow,
    updateFormMeta,
    updateSettings,
    updateLogic,
    reorderSections,
    addSection,
    updateSection,
    deleteSection,
    addField,
    updateField,
    deleteField,
    duplicateField,
    copyField,
    pasteField,
    moveFieldByOffset,
    moveField,
  };
}
