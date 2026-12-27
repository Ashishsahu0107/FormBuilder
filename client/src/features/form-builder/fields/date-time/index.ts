import { FIELD_REGISTRY } from "../../utils/field-registry";

export const DATE_TIME_FIELD_TYPES = new Set([
  "date",
  "time",
  "datetime",
  "dob",
]);

export const dateTimeFieldDefinitions = FIELD_REGISTRY.filter((d) =>
  DATE_TIME_FIELD_TYPES.has(d.type),
);
