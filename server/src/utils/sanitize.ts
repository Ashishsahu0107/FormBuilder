/**
 * Escapes special regular expression characters in user-provided search strings
 * to prevent ReDoS and unintended regex matching in MongoDB `$regex` queries.
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection (CSV/XLSX) by prefixing cells
 * that start with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote.
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}
