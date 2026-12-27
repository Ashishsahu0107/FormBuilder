import { FIELD_REGISTRY } from "../../utils/field-registry";

export const LAYOUT_FIELD_TYPES = new Set([
  "heading",
  "paragraph",
  "divider",
  "spacer",
  "page_break",
  "section",
]);

export const layoutFieldDefinitions = FIELD_REGISTRY.filter((d) =>
  LAYOUT_FIELD_TYPES.has(d.type),
);
