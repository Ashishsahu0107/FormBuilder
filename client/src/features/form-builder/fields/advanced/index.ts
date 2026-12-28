import { FIELD_REGISTRY } from "../../utils/field-registry";

export const ADVANCED_FIELD_TYPES = new Set([
  "address",
  "table",
  "hidden",
  "repeater",
  "calculation",
]);

export const advancedFieldDefinitions = FIELD_REGISTRY.filter((d) =>
  ADVANCED_FIELD_TYPES.has(d.type),
);
