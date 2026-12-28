import type { FormField, FormSchema, FormSection } from "../types/schema";
import type { PrintFieldConfig, PrintSettings } from "../types/print";
import { resolveEffectivePrintConfig } from "../utils/display-settings";
import {
  getPaperDimensionsPx,
  toPx,
} from "@/features/form-builder/print/paper-sizes";

export interface PaginatedFieldEntry {
  field: FormField;
  sectionId: string;
  questionNumber: number | null;
  config: PrintFieldConfig;
}

export interface PaginatedSectionChunk {
  section: FormSection;
  showSectionHeader: boolean;
  fields: PaginatedFieldEntry[];
}

export interface PrintPage {
  pageNumber: number;
  chunks: PaginatedSectionChunk[];
}

export function estimateFieldHeightPx(
  field: FormField,
  cfg: PrintFieldConfig,
  mode: "blank" | "filled",
  answers: Record<string, unknown>,
): number {
  if (cfg.hideInPrint) return 0;
  if (field.type === "page_break") return 0;
  if (field.type === "divider") return 20;
  if (field.type === "spacer") return 28;
  if (field.type === "heading") return 40;
  if (field.type === "paragraph") return 48;

  if (cfg.height && cfg.height > 0) {
    return cfg.height + 34;
  }

  const lines = cfg.lines || (field.type === "textarea" ? 4 : 1);
  const lineH = cfg.lineSpacing || 22;
  const labelH = cfg.labelPosition === "left" ? 8 : 24;
  const answerSpace = cfg.answerSpace ?? 8;

  if (field.type === "table") {
    const tCfg = field.tableConfig;
    const rawRows = Array.isArray(answers[field.id])
      ? (answers[field.id] as unknown[]).length
      : 0;
    const rows =
      mode === "filled" && rawRows > 0
        ? rawRows
        : cfg.tableRows ||
          (tCfg?.rowMode === "fixed"
            ? tCfg.fixedRows || 3
            : Math.max(tCfg?.minRows || 3, 3));
    const rowH = cfg.height || tCfg?.rowHeight || 28;
    const headerH = tCfg?.showHeader === false ? 0 : 28;
    return labelH + headerH + rows * rowH + answerSpace + 12;
  }

  if (
    (field.type === "radio" ||
      field.type === "checkbox" ||
      field.type === "select" ||
      field.type === "multiselect") &&
    Array.isArray(field.options)
  ) {
    if (cfg.style === "horizontal" || cfg.style === "inline") {
      return labelH + 34 + answerSpace;
    }
    return labelH + Math.max(1, field.options.length) * 22 + answerSpace;
  }

  if (field.type === "address") return labelH + 92 + answerSpace;
  if (field.type === "signature") return labelH + 76 + answerSpace;
  if (field.type === "repeater") {
    const rows = cfg.tableRows || 4;
    return labelH + (rows + 1) * 28 + answerSpace;
  }

  if (mode === "filled") {
    const val = answers[field.id];
    if (typeof val === "string" && val.length > 80) {
      const estLines = Math.max(lines, Math.ceil(val.length / 65));
      return labelH + estLines * 20 + answerSpace;
    }
  }

  return labelH + Math.max(30, lines * lineH) + answerSpace;
}

export function paginateFormForPrint(
  schema: FormSchema,
  settings: PrintSettings,
  mode: "blank" | "filled" = "blank",
  answers: Record<string, unknown> = {},
): PrintPage[] {
  const dims = getPaperDimensionsPx(settings);
  const mTop = toPx(settings.margins.top, settings.unit);
  const mBottom = toPx(settings.margins.bottom, settings.unit);
  const headerH = settings.header.enabled ? 62 + settings.header.spacing : 0;
  const footerH =
    settings.footer.enabled || settings.pageNumbering.enabled
      ? 36 + settings.footer.spacing
      : 0;

  const usableHeight = Math.max(
    180,
    dims.heightPx - mTop - mBottom - headerH - footerH,
  );

  const pages: PrintPage[] = [{ pageNumber: 1, chunks: [] }];
  let currentY = 0;
  let questionCounter = 0;
  const cols = settings.layout.columns || 1;
  const fieldGap = settings.layout.fieldSpacing || 12;

  const startNewPage = () => {
    pages.push({ pageNumber: pages.length + 1, chunks: [] });
    currentY = 0;
  };

  const pushToCurrentPage = (
    section: FormSection,
    showHeader: boolean,
    entry?: PaginatedFieldEntry,
  ) => {
    const page = pages[pages.length - 1];
    let chunk = page.chunks.find((c) => c.section.id === section.id);
    if (!chunk) {
      chunk = {
        section,
        showSectionHeader: showHeader,
        fields: [],
      };
      page.chunks.push(chunk);
    }
    if (entry) {
      chunk.fields.push(entry);
    }
  };

  for (const section of schema.sections || []) {
    let sectionHeaderPending = Boolean(section.title);
    if (sectionHeaderPending) {
      if (
        currentY + 42 > usableHeight &&
        pages[pages.length - 1].chunks.length > 0
      ) {
        startNewPage();
      }
      currentY += 42;
    }

    let rowSpanUsed = 0;
    let rowMaxHeight = 0;

    for (const field of section.fields || []) {
      const cfg: PrintFieldConfig = resolveEffectivePrintConfig(
        field,
        settings.fields?.[field.id],
        settings.defaultFieldStyle,
      );

      if (cfg.hideInPrint) continue;

      if (field.type === "page_break" || cfg.pageBreakBefore) {
        if (pages[pages.length - 1].chunks.length > 0) {
          startNewPage();
          rowSpanUsed = 0;
          rowMaxHeight = 0;
        }
        if (field.type === "page_break") continue;
      }

      const isLayoutField = [
        "heading",
        "paragraph",
        "divider",
        "spacer",
        "page_break",
      ].includes(field.type);

      if (!isLayoutField) {
        questionCounter += 1;
      }

      const estH = estimateFieldHeightPx(field, cfg, mode, answers) + fieldGap;

      // Determine grid units for multi-column flow
      const fieldSpan =
        cols === 1 || cfg.width === "full" || isLayoutField
          ? cols
          : cfg.width === "half"
            ? Math.max(1, Math.round(cols / 2))
            : 1;

      const needsNewRow = rowSpanUsed === 0 || rowSpanUsed + fieldSpan > cols;
      const heightToAdd = needsNewRow ? estH : Math.max(0, estH - rowMaxHeight);

      if (
        currentY + heightToAdd > usableHeight &&
        pages[pages.length - 1].chunks.length > 0
      ) {
        startNewPage();
        rowSpanUsed = 0;
        rowMaxHeight = 0;
      }

      if (rowSpanUsed + fieldSpan > cols || rowSpanUsed === 0) {
        currentY += estH;
        rowSpanUsed = fieldSpan;
        rowMaxHeight = estH;
      } else {
        if (estH > rowMaxHeight) {
          currentY += estH - rowMaxHeight;
          rowMaxHeight = estH;
        }
        rowSpanUsed += fieldSpan;
      }

      pushToCurrentPage(section, sectionHeaderPending, {
        field,
        sectionId: section.id,
        questionNumber: isLayoutField ? null : questionCounter,
        config: cfg,
      });
      sectionHeaderPending = false;

      if (cfg.pageBreakAfter) {
        startNewPage();
        rowSpanUsed = 0;
        rowMaxHeight = 0;
      }
    }
  }

  if (pages.length > 1 && pages[pages.length - 1].chunks.length === 0) {
    pages.pop();
  }

  return pages;
}
