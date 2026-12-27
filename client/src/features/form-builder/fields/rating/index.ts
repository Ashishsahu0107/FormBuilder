import { FIELD_REGISTRY } from "../../utils/field-registry";

export const RATING_FIELD_TYPES = new Set(["rating", "slider"]);

export const ratingFieldDefinitions = FIELD_REGISTRY.filter((d) =>
  RATING_FIELD_TYPES.has(d.type),
);
