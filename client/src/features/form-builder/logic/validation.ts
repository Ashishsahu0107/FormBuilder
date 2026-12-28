import type { FormField, FormSchema, ValidationRule } from "../types/schema";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s\-().]{7,20}$/;
const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

const NON_INPUT_TYPES = new Set([
  "heading",
  "paragraph",
  "divider",
  "spacer",
  "image_block",
  "video",
  "page_break",
  "section",
]);

function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return true;
  if (Array.isArray(value) && value.length === 0) return true;
  if (typeof value === "number" && Number.isNaN(value)) return true;
  if (typeof value === "object" && !Array.isArray(value)) {
    const vals = Object.values(value as Record<string, unknown>);
    return vals.every((v) => v === undefined || v === null || v === "");
  }
  return false;
}

function getRule(
  field: FormField,
  type: ValidationRule["type"],
): ValidationRule | undefined {
  return field.validation?.find((r) => r.type === type);
}

export function validateFieldValue(
  field: FormField,
  value: unknown,
  overrideRequired?: boolean,
): string | null {
  if (NON_INPUT_TYPES.has(field.type)) return null;

  const isRequired = overrideRequired ?? field.required;
  const customRequiredMsg = getRule(field, "required")?.message;

  if (isRequired && isEmptyValue(value)) {
    return (
      customRequiredMsg ||
      (field.config?.customError as string) ||
      `${field.label} is required`
    );
  }

  if (isEmptyValue(value)) return null;

  // Type-specific built-in format validation
  if (field.type === "email") {
    if (!EMAIL_REGEX.test(String(value).trim())) {
      return (
        getRule(field, "email")?.message || "Please enter a valid email address"
      );
    }
  }

  if (field.type === "phone") {
    if (!PHONE_REGEX.test(String(value).trim())) {
      return (
        getRule(field, "phone")?.message || "Please enter a valid phone number"
      );
    }
  }

  if (field.type === "url") {
    if (!URL_REGEX.test(String(value).trim())) {
      return (
        getRule(field, "url")?.message ||
        "Please enter a valid URL starting with http:// or https://"
      );
    }
  }

  if (field.type === "table") {
    const rows = Array.isArray(value)
      ? (value as Record<string, unknown>[])
      : [];
    const tCfg = field.tableConfig;
    const minRows =
      tCfg?.rowMode === "fixed" ? tCfg.fixedRows || 1 : tCfg?.minRows || 0;
    const maxRows =
      tCfg?.rowMode === "fixed" ? tCfg.fixedRows || 50 : tCfg?.maxRows || 100;

    if (rows.length < minRows) {
      return `Please provide at least ${minRows} row(s) in ${field.label}`;
    }
    if (rows.length > maxRows) {
      return `${field.label} allows at most ${maxRows} row(s)`;
    }

    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const row = rows[rIdx] || {};
      for (const col of tCfg?.columns || []) {
        const key = col.name || col.id;
        const cellVal = row[key];
        const empty =
          cellVal === undefined || cellVal === null || cellVal === "";
        if (col.required && empty) {
          return `Row ${rIdx + 1}: "${col.label}" is required`;
        }
        if (!empty && col.type === "email" && !EMAIL_REGEX.test(String(cellVal).trim())) {
          return `Row ${rIdx + 1}: "${col.label}" must be a valid email`;
        }
        if (!empty && col.type === "number" && Number.isNaN(Number(cellVal))) {
          return `Row ${rIdx + 1}: "${col.label}" must be a valid number`;
        }
      }
    }
    return null;
  }

  if (field.type === "number" || field.type === "slider") {
    const num = Number(value);
    if (Number.isNaN(num)) {
      return `${field.label} must be a valid number`;
    }
    const minRule = getRule(field, "min");
    if (minRule && minRule.value !== undefined && num < Number(minRule.value)) {
      return (
        minRule.message || `${field.label} must be at least ${minRule.value}`
      );
    }
    const maxRule = getRule(field, "max");
    if (maxRule && maxRule.value !== undefined && num > Number(maxRule.value)) {
      return (
        maxRule.message || `${field.label} must be at most ${maxRule.value}`
      );
    }
  }

  if (
    ["text", "textarea", "password", "email", "phone", "url"].includes(
      field.type,
    )
  ) {
    const str = String(value);
    const minLen = getRule(field, "minLength");
    if (
      minLen &&
      minLen.value !== undefined &&
      str.length < Number(minLen.value)
    ) {
      return (
        minLen.message ||
        `${field.label} must be at least ${minLen.value} characters`
      );
    }
    const maxLen = getRule(field, "maxLength");
    if (
      maxLen &&
      maxLen.value !== undefined &&
      str.length > Number(maxLen.value)
    ) {
      return (
        maxLen.message ||
        `${field.label} must be at most ${maxLen.value} characters`
      );
    }
    const patternRule = getRule(field, "pattern");
    if (patternRule && patternRule.value) {
      try {
        const regex = new RegExp(String(patternRule.value));
        if (!regex.test(str)) {
          return patternRule.message || `${field.label} format is invalid`;
        }
      } catch {
        // Ignore invalid regex configured by author
      }
    }
  }

  if (
    (field.type === "file" || field.type === "image") &&
    typeof value === "object" &&
    value !== null
  ) {
    const fileMeta = value as { name?: string; size?: number; type?: string };
    const maxSizeMB = Number(field.config?.maxSizeMB || 5);
    if (fileMeta.size && fileMeta.size > maxSizeMB * 1024 * 1024) {
      return `File size must be under ${maxSizeMB} MB`;
    }
    const accepted = field.config?.acceptedTypes as string[] | undefined;
    if (accepted && accepted.length > 0 && fileMeta.name) {
      const lowerName = fileMeta.name.toLowerCase();
      const matches = accepted.some((acc) => {
        const a = acc.trim().toLowerCase();
        if (a.startsWith(".")) return lowerName.endsWith(a);
        if (a.endsWith("/*")) return fileMeta.type?.startsWith(a.slice(0, -1));
        return fileMeta.type?.toLowerCase() === a;
      });
      if (!matches) {
        return `Accepted formats: ${accepted.join(", ")}`;
      }
    }
  }

  return null;
}

export function validateSchemaValues(
  schema: FormSchema,
  values: Record<string, unknown>,
  fieldOverrides: Record<
    string,
    { hidden?: boolean; disabled?: boolean; required?: boolean }
  > = {},
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const section of schema.sections) {
    for (const field of section.fields) {
      const ov = fieldOverrides[field.id];
      const isHidden = ov?.hidden ?? field.hidden;
      if (isHidden) continue;
      const err = validateFieldValue(
        field,
        values[field.id],
        ov?.required ?? field.required,
      );
      if (err) errors[field.id] = err;
    }
  }
  return errors;
}
