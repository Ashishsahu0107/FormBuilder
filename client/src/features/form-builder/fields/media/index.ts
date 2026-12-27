import { FIELD_REGISTRY } from "../../utils/field-registry";

export const MEDIA_FIELD_TYPES = new Set([
  "file",
  "image",
  "image_block",
  "video",
  "signature",
]);

export const mediaFieldDefinitions = FIELD_REGISTRY.filter((d) =>
  MEDIA_FIELD_TYPES.has(d.type),
);
