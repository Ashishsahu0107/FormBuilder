import { FIELD_REGISTRY } from "../../utils/field-registry";

export const CHOICE_FIELD_TYPES = new Set([
  "select",
  "radio",
  "checkbox",
  "yesno",
  "multiselect",
]);

export const choiceFieldDefinitions = FIELD_REGISTRY.filter((d) =>
  CHOICE_FIELD_TYPES.has(d.type),
);
