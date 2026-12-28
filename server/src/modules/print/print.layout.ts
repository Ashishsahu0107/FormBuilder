import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";
import {
  PAPER_SIZES_MM,
  printSettingsSchema,
  type PrintSettingsInput,
} from "./print.schema";

const MM_TO_PT = 72 / 25.4;
const IN_TO_PT = 72;

export function mergePrintSettings(raw?: unknown): PrintSettingsInput {
  const parsed = printSettingsSchema.safeParse(raw || {});
  if (parsed.success) return parsed.data;
  return printSettingsSchema.parse({});
}

export function unitToPt(value: number, unit: "mm" | "in"): number {
  return unit === "in" ? value * IN_TO_PT : value * MM_TO_PT;
}

export function getPaperDimensionsPt(settings: PrintSettingsInput): {
  widthPt: number;
  heightPt: number;
  widthMm: number;
  heightMm: number;
} {
  let wMm = 210;
  let hMm = 297;

  if (settings.paperSize === "Custom") {
    wMm =
      settings.unit === "in"
        ? settings.customWidth * 25.4
        : settings.customWidth;
    hMm =
      settings.unit === "in"
        ? settings.customHeight * 25.4
        : settings.customHeight;
  } else {
    const dim = PAPER_SIZES_MM[settings.paperSize] || PAPER_SIZES_MM.A4;
    wMm = dim.width;
    hMm = dim.height;
  }

  if (settings.orientation === "landscape") {
    [wMm, hMm] = [hMm, wMm];
  }

  return {
    widthMm: Math.round(wMm * 100) / 100,
    heightMm: Math.round(hMm * 100) / 100,
    widthPt: wMm * MM_TO_PT,
    heightPt: hMm * MM_TO_PT,
  };
}

export function getDefaultStyleForFieldType(type: string): string {
  switch (type) {
    case "text":
    case "email":
    case "url":
    case "password":
      return "underline";
    case "textarea":
      return "ruled";
    case "phone":
      return "digit_boxes";
    case "number":
      return "small_box";
    case "date":
    case "dob":
    case "datetime":
      return "ddmmyyyy";
    case "select":
    case "multiselect":
      return "option_list";
    case "radio":
    case "yesno":
      return "circles";
    case "checkbox":
      return "square_boxes";
    case "address":
      return "multiple_lines";
    case "signature":
      return "signature_line";
    case "rating":
    case "slider":
      return "stars";
    case "file":
    case "image":
      return "attachment";
    case "repeater":
      return "table_bordered";
    case "heading":
      return "section_heading";
    case "divider":
      return "divider";
    default:
      return "underline";
  }
}

function mapDisplayStyleToPdfStyle(
  displayStyle: string,
  fieldType: string,
  lines?: number,
): string {
  switch (displayStyle) {
    case "writing_line":
      if (fieldType === "textarea") return "ruled";
      return (lines ?? 1) > 1 ? "multiple_lines" : "underline";
    case "char_boxes":
      return fieldType === "phone" || fieldType === "date" || fieldType === "dob"
        ? "digit_boxes"
        : "char_boxes";
    case "rectangle_box":
      return fieldType === "textarea" ? "blank_rectangle" : "box";
    case "table_cell":
      return "table_bordered";
    case "blank_area":
      return fieldType === "textarea" ? "large_multiline" : "large_box";
    case "checkbox":
      return fieldType === "select" || fieldType === "multiselect"
        ? "checkbox_list"
        : "square_boxes";
    case "signature_area":
      return "signature_box";
    case "photo_placeholder":
      return "attachment";
    default:
      return "underline";
  }
}

export function resolveFieldPrintConfig(
  field: any,
  settings: PrintSettingsInput,
): Record<string, any> {
  const merged: Record<string, any> = {
    ...settings.defaultFieldStyle,
    ...(settings.fields?.[field.id] || {}),
  };
  const pd = field.printDisplay;
  if (!pd || typeof pd !== "object") return merged;

  if (pd.displayStyle) {
    merged.style = mapDisplayStyleToPdfStyle(
      pd.displayStyle,
      field.type,
      pd.lines ?? merged.lines,
    );
  }
  if (pd.width !== undefined) merged.width = pd.width;
  if (pd.customWidthPct !== undefined) merged.customWidthPct = pd.customWidthPct;
  if (pd.height !== undefined) merged.height = pd.height;
  if (pd.labelPosition !== undefined) merged.labelPosition = pd.labelPosition;
  if (pd.borderStyle !== undefined) merged.borderStyle = pd.borderStyle;
  if (pd.lineSpacing !== undefined) merged.lineSpacing = pd.lineSpacing;
  if (pd.lines !== undefined) merged.lines = pd.lines;
  if (pd.tableRows !== undefined) merged.tableRows = pd.tableRows;
  if (pd.tableCols !== undefined) merged.tableCols = pd.tableCols;
  return merged;
}

export function estimateFieldHeightPt(
  field: any,
  fieldCfg: Record<string, any>,
  mode: "blank" | "filled",
  answers: Record<string, unknown>,
): number {
  if (fieldCfg.hideInPrint) return 0;
  if (field.type === "page_break") return 0;
  if (field.type === "divider") return 18;
  if (field.type === "spacer") return 24;
  if (field.type === "heading") return 34;
  if (field.type === "paragraph") return 40;

  if (fieldCfg.height && typeof fieldCfg.height === "number") {
    return fieldCfg.height * 0.75 + 28;
  }

  const lines = fieldCfg.lines || (field.type === "textarea" ? 4 : 1);
  const lineH = (fieldCfg.lineSpacing || 16) * 0.85;
  const labelH = fieldCfg.labelPosition === "left" ? 6 : 18;
  const answerSpace = (fieldCfg.answerSpace ?? 8) * 0.75;

  if (
    (field.type === "radio" ||
      field.type === "checkbox" ||
      field.type === "select" ||
      field.type === "multiselect") &&
    Array.isArray(field.options)
  ) {
    const style = fieldCfg.style || getDefaultStyleForFieldType(field.type);
    if (style === "horizontal" || style === "inline") {
      return labelH + 26 + answerSpace;
    }
    return labelH + Math.max(1, field.options.length) * 16 + answerSpace;
  }

  if (field.type === "address") {
    return labelH + 3 * 22 + answerSpace;
  }

  if (field.type === "signature") {
    return labelH + 54 + answerSpace;
  }

  if (field.type === "repeater" || field.type === "table") {
    const tCfg = field.tableConfig || {};
    const rows =
      mode === "filled" && Array.isArray(answers[field.id]) && (answers[field.id] as unknown[]).length > 0
        ? (answers[field.id] as unknown[]).length
        : fieldCfg.tableRows ||
          (tCfg.rowMode === "fixed" ? tCfg.fixedRows || 3 : Math.max(tCfg.minRows || 3, 3));
    return labelH + (Math.min(rows, 12) + 1) * 20 + answerSpace;
  }

  if (field.type === "image" || field.type === "file") {
    return labelH + 64 + answerSpace;
  }

  if (mode === "filled") {
    const val = answers[field.id];
    if (typeof val === "string" && val.length > 80) {
      const estLines = Math.max(lines, Math.ceil(val.length / 70));
      return labelH + estLines * 14 + answerSpace;
    }
  }

  return labelH + Math.max(22, lines * lineH) + answerSpace;
}

export function computePaginatedLayout(
  schema: any,
  settings: PrintSettingsInput,
  mode: "blank" | "filled",
  answers: Record<string, unknown> = {},
) {
  const dims = getPaperDimensionsPt(settings);
  const mTop = unitToPt(settings.margins.top, settings.unit);
  const mBottom = unitToPt(settings.margins.bottom, settings.unit);
  const headerH = settings.header.enabled ? 46 + settings.header.spacing : 0;
  const footerH =
    settings.footer.enabled || settings.pageNumbering.enabled
      ? 28 + settings.footer.spacing
      : 0;

  const usableHeight = Math.max(120, dims.heightPt - mTop - mBottom - headerH - footerH);
  const pages: { pageNumber: number; items: { sectionId: string; fieldId: string }[] }[] = [
    { pageNumber: 1, items: [] },
  ];

  let currentY = 0;
  const fieldGap = settings.layout.fieldSpacing * 0.75;

  for (const section of schema?.sections || []) {
    if (section.title) {
      if (currentY + 28 > usableHeight && pages[pages.length - 1].items.length > 0) {
        pages.push({ pageNumber: pages.length + 1, items: [] });
        currentY = 0;
      }
      currentY += 28;
    }

    for (const field of section.fields || []) {
      const cfg = resolveFieldPrintConfig(field, settings);
      if (cfg.hideInPrint) continue;

      if (field.type === "page_break" || cfg.pageBreakBefore) {
        if (pages[pages.length - 1].items.length > 0) {
          pages.push({ pageNumber: pages.length + 1, items: [] });
          currentY = 0;
        }
        if (field.type === "page_break") continue;
      }

      const estH = estimateFieldHeightPt(field, cfg, mode, answers) + fieldGap;
      if (currentY + estH > usableHeight && pages[pages.length - 1].items.length > 0) {
        pages.push({ pageNumber: pages.length + 1, items: [] });
        currentY = 0;
      }

      pages[pages.length - 1].items.push({
        sectionId: section.id,
        fieldId: field.id,
      });
      currentY += estH;

      if (cfg.pageBreakAfter) {
        pages.push({ pageNumber: pages.length + 1, items: [] });
        currentY = 0;
      }
    }
  }

  // Remove trailing empty page if any (unless it's the only page)
  if (pages.length > 1 && pages[pages.length - 1].items.length === 0) {
    pages.pop();
  }

  return {
    paper: dims,
    usableHeightPt: usableHeight,
    pageCount: pages.length,
    pages,
  };
}

export interface PdfRenderItem {
  formTitle: string;
  formDescription?: string;
  schema: any;
  mode: "blank" | "filled";
  answers?: Record<string, unknown>;
  submissionMeta?: {
    id?: string;
    submittedAt?: string | Date;
    respondentEmail?: string;
    respondentName?: string;
  };
}

export function findUnicodeFontPath(): string | null {
  const candidates = [
    "C:\\Windows\\Fonts\\Nirmala.ttf",
    "C:\\Windows\\Fonts\\arial.ttf",
    "C:\\Windows\\Fonts\\segoeui.ttf",
    "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {
      // ignore
    }
  }
  return null;
}

export function formatAnswerText(val: unknown): string {
  if (val === undefined || val === null) return "";
  if (Array.isArray(val)) return val.map((v) => String(v)).join(", ");
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

export function decodeDataImage(dataUri: unknown): Buffer | null {
  if (typeof dataUri !== "string") return null;
  if (!dataUri.startsWith("data:image/")) return null;
  const parts = dataUri.split(",");
  if (parts.length < 2 || !parts[1]) return null;
  try {
    return Buffer.from(parts[1], "base64");
  } catch {
    return null;
  }
}

