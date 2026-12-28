import { nanoid } from "nanoid";
import type { FormField, FormSchema, FormSection } from "../types/schema";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export function normalizeSchema(raw: any, fallbackTitle: string): FormSchema {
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

export function cloneFieldsForInsert(
  sections: FormSection[],
  incomingFields: FormField[],
): FormField[] {
  const existingIds = new Set(sections.flatMap((s) => s.fields.map((f) => f.id)));
  const existingNames = new Set(
    sections.flatMap((s) => s.fields.map((f) => f.name)),
  );

  return incomingFields.map((orig) => {
    const copy = JSON.parse(JSON.stringify(orig)) as FormField;
    let newId = `field_${nanoid(8)}`;
    while (existingIds.has(newId)) newId = `field_${nanoid(8)}`;
    existingIds.add(newId);

    let newName = copy.name || "field";
    if (existingNames.has(newName)) {
      newName = `${newName}_${nanoid(4)}`;
    }
    existingNames.add(newName);

    return { ...copy, id: newId, name: newName };
  });
}

export function moveFieldBetweenSections(
  sections: FormSection[],
  activeId: string,
  overId: string,
): FormSection[] | null {
  let sourceSecIdx = -1;
  let sourceFieldIdx = -1;
  let targetSecIdx = -1;
  let targetFieldIdx = -1;

  sections.forEach((sec, sIdx) => {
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

  if (sourceSecIdx === -1 || targetSecIdx === -1) return null;

  const nextSections = sections.map((s) => ({ ...s, fields: [...s.fields] }));
  const [moved] = nextSections[sourceSecIdx].fields.splice(sourceFieldIdx, 1);
  nextSections[targetSecIdx].fields.splice(targetFieldIdx, 0, moved);
  return nextSections;
}
