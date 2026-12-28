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

function isEmpty(val: unknown): boolean {
  if (val === undefined || val === null || val === "") return true;
  if (Array.isArray(val) && val.length === 0) return true;
  if (typeof val === "number" && Number.isNaN(val)) return true;
  if (typeof val === "object" && !Array.isArray(val)) {
    return Object.values(val as Record<string, unknown>).every(
      (v) => v === undefined || v === null || v === "",
    );
  }
  return false;
}

function evaluateCondition(cond: any, values: Record<string, unknown>): boolean {
  const val = values[cond.fieldId];
  switch (cond.operator) {
    case "equals":
      return val === cond.value;
    case "not_equals":
      return val !== cond.value;
    case "contains":
      return Array.isArray(val)
        ? val.includes(cond.value)
        : String(val || "").includes(String(cond.value));
    case "not_contains":
      return Array.isArray(val)
        ? !val.includes(cond.value)
        : !String(val || "").includes(String(cond.value));
    case "is_empty":
      return isEmpty(val);
    case "is_not_empty":
      return !isEmpty(val);
    case "greater_than":
      return Number(val) > Number(cond.value);
    case "less_than":
      return Number(val) < Number(cond.value);
    case "starts_with":
      return String(val || "").startsWith(String(cond.value || ""));
    case "ends_with":
      return String(val || "").endsWith(String(cond.value || ""));
    default:
      return false;
  }
}

export function validateSubmissionAgainstSchema(
  schema: any,
  rawValues: Record<string, unknown>,
): {
  valid: boolean;
  errors: Record<string, string>;
  sanitizedValues: Record<string, unknown>;
} {
  const errors: Record<string, string> = {};
  const sanitizedValues: Record<string, unknown> = {};

  const sections = Array.isArray(schema?.sections) ? schema.sections : [];
  const logic = Array.isArray(schema?.logic) ? schema.logic : [];

  // Compute logic overrides
  const overrides: Record<string, { hidden?: boolean; required?: boolean }> = {};
  for (const rule of logic) {
    const results = (rule.conditions || []).map((c: any) =>
      evaluateCondition(c, rawValues),
    );
    const match =
      rule.conditionOperator === "ANY"
        ? results.some(Boolean)
        : results.every(Boolean);
    if (match) {
      for (const action of rule.actions || []) {
        if (!overrides[action.fieldId]) overrides[action.fieldId] = {};
        if (action.type === "SHOW") overrides[action.fieldId].hidden = false;
        if (action.type === "HIDE") overrides[action.fieldId].hidden = true;
        if (action.type === "REQUIRE") overrides[action.fieldId].required = true;
      }
    }
  }

  for (const section of sections) {
    for (const field of section.fields || []) {
      if (NON_INPUT_TYPES.has(field.type)) continue;

      const val = rawValues[field.id];
      const ov = overrides[field.id];
      const isHidden = ov?.hidden ?? field.hidden;
      const isRequired = ov?.required ?? field.required;

      if (val !== undefined) {
        sanitizedValues[field.id] = val;
      }

      if (isHidden) continue;

      if (isRequired && isEmpty(val)) {
        errors[field.id] =
          (field.config?.customError as string) ||
          `${field.label || "Field"} is required`;
        continue;
      }

      if (isEmpty(val)) continue;

      if (field.type === "email" && !EMAIL_REGEX.test(String(val).trim())) {
        errors[field.id] = "Invalid email address";
      } else if (
        field.type === "phone" &&
        !PHONE_REGEX.test(String(val).trim())
      ) {
        errors[field.id] = "Invalid phone number";
      } else if (field.type === "url" && !URL_REGEX.test(String(val).trim())) {
        errors[field.id] = "Invalid URL";
      } else if (field.type === "number" || field.type === "slider") {
        const num = Number(val);
        if (Number.isNaN(num)) {
          errors[field.id] = `${field.label} must be a number`;
        } else {
          const rules = Array.isArray(field.validation) ? field.validation : [];
          for (const r of rules) {
            if (r.type === "min" && r.value !== undefined && num < Number(r.value)) {
              errors[field.id] = r.message || `Minimum value is ${r.value}`;
            }
            if (r.type === "max" && r.value !== undefined && num > Number(r.value)) {
              errors[field.id] = r.message || `Maximum value is ${r.value}`;
            }
          }
        }
      } else if (
        ["text", "textarea", "password", "email", "phone", "url"].includes(
          field.type,
        )
      ) {
        const str = String(val);
        const rules = Array.isArray(field.validation) ? field.validation : [];
        for (const r of rules) {
          if (
            r.type === "minLength" &&
            r.value !== undefined &&
            str.length < Number(r.value)
          ) {
            errors[field.id] =
              r.message || `Minimum length is ${r.value} characters`;
          }
          if (
            r.type === "maxLength" &&
            r.value !== undefined &&
            str.length > Number(r.value)
          ) {
            errors[field.id] =
              r.message || `Maximum length is ${r.value} characters`;
          }
          if (r.type === "pattern" && r.value) {
            try {
              const regex = new RegExp(String(r.value));
              if (!regex.test(str)) {
                errors[field.id] = r.message || "Invalid format";
              }
            } catch {}
          }
        }
      } else if (field.type === "table") {
        const rows = Array.isArray(val)
          ? (val as Record<string, unknown>[])
          : [];
        const tCfg = field.tableConfig || {};
        const minRows =
          tCfg.rowMode === "fixed" ? tCfg.fixedRows || 1 : tCfg.minRows || 0;
        const maxRows =
          tCfg.rowMode === "fixed" ? tCfg.fixedRows || 50 : tCfg.maxRows || 100;

        if (rows.length < minRows) {
          errors[field.id] = `Please provide at least ${minRows} row(s)`;
        } else if (rows.length > maxRows) {
          errors[field.id] = `Maximum ${maxRows} row(s) allowed`;
        } else {
          for (let rIdx = 0; rIdx < rows.length; rIdx++) {
            const row = rows[rIdx] || {};
            for (const col of tCfg.columns || []) {
              const key = col.name || col.id;
              const cellVal = row[key];
              const empty =
                cellVal === undefined || cellVal === null || cellVal === "";
              if (col.required && empty) {
                errors[field.id] = `Row ${rIdx + 1}: "${col.label}" is required`;
                break;
              }
              if (
                !empty &&
                col.type === "email" &&
                !EMAIL_REGEX.test(String(cellVal).trim())
              ) {
                errors[field.id] = `Row ${rIdx + 1}: "${col.label}" is invalid`;
                break;
              }
              if (
                !empty &&
                col.type === "number" &&
                Number.isNaN(Number(cellVal))
              ) {
                errors[field.id] =
                  `Row ${rIdx + 1}: "${col.label}" must be a number`;
                break;
              }
            }
            if (errors[field.id]) break;
          }
        }
      } else if (
        (field.type === "file" || field.type === "image") &&
        typeof val === "object" &&
        val !== null
      ) {
        const fileObj = val as {
          name?: string;
          size?: number;
          type?: string;
          dataUrl?: string;
        };
        const maxSizeMB = Number(field.config?.maxSizeMB || 5);
        if (fileObj.size && fileObj.size > maxSizeMB * 1024 * 1024) {
          errors[field.id] = `File exceeds ${maxSizeMB} MB limit`;
        }
        if (fileObj.name && (/[/\\]|\.\./.test(fileObj.name))) {
          errors[field.id] = "Invalid filename";
        }
        const BLOCKED_EXTENSIONS = [
          ".exe", ".bat", ".cmd", ".sh", ".ps1", ".js", ".mjs", ".cjs",
          ".html", ".htm", ".svg", ".php", ".jsp", ".asp", ".aspx", ".dll",
        ];
        if (fileObj.name) {
          const lowerName = fileObj.name.toLowerCase();
          if (BLOCKED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
            errors[field.id] = "File type is not permitted for security reasons";
          }
        }
        if (fileObj.dataUrl && typeof fileObj.dataUrl === "string") {
          const lowerData = fileObj.dataUrl.slice(0, 64).toLowerCase();
          if (
            lowerData.startsWith("data:image/svg+xml") ||
            lowerData.startsWith("data:text/html") ||
            lowerData.startsWith("data:application/javascript")
          ) {
            errors[field.id] = "Unsafe file content type";
          }
        }
        if (field.type === "image" && fileObj.type) {
          const allowedImg = [
            "image/png",
            "image/jpeg",
            "image/jpg",
            "image/webp",
            "image/gif",
          ];
          if (!allowedImg.includes(fileObj.type.toLowerCase())) {
            errors[field.id] = "Only PNG, JPEG, WEBP, or GIF images are allowed";
          }
        }
        const accepted = field.config?.acceptedTypes as string[] | undefined;
        if (accepted && accepted.length > 0 && fileObj.name && !errors[field.id]) {
          const lower = fileObj.name.toLowerCase();
          const ok = accepted.some((a) => {
            const acc = a.trim().toLowerCase();
            if (acc.startsWith(".")) return lower.endsWith(acc);
            if (acc.endsWith("/*")) return fileObj.type?.startsWith(acc.slice(0, -1));
            return fileObj.type?.toLowerCase() === acc;
          });
          if (!ok) {
            errors[field.id] = `Disallowed file type. Allowed: ${accepted.join(", ")}`;
          }
        }
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitizedValues,
  };
}
