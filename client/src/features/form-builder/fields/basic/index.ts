import { FIELD_REGISTRY } from "../../utils/field-registry";

export const BASIC_FIELD_TYPES = new Set([
  "text",
  "textarea",
  "email",
  "phone",
  "number",
  "url",
  "password",
]);

export const basicFieldDefinitions = FIELD_REGISTRY.filter((d) =>
  BASIC_FIELD_TYPES.has(d.type),
);
