import type { PaperSize, PrintSettings, PrintUnit } from "../types/print";

export const PAPER_SIZES_MM: Record<
  Exclude<PaperSize, "Custom">,
  { label: string; widthMm: number; heightMm: number }
> = {
  A0: { label: "A0 (841 × 1189 mm)", widthMm: 841, heightMm: 1189 },
  A1: { label: "A1 (594 × 841 mm)", widthMm: 594, heightMm: 841 },
  A2: { label: "A2 (420 × 594 mm)", widthMm: 420, heightMm: 594 },
  A3: { label: "A3 (297 × 420 mm)", widthMm: 297, heightMm: 420 },
  A4: { label: "A4 (210 × 297 mm)", widthMm: 210, heightMm: 297 },
  A5: { label: "A5 (148 × 210 mm)", widthMm: 148, heightMm: 210 },
  A6: { label: "A6 (105 × 148 mm)", widthMm: 105, heightMm: 148 },
  Letter: { label: "Letter (8.5 × 11 in)", widthMm: 215.9, heightMm: 279.4 },
  Legal: { label: "Legal (8.5 × 14 in)", widthMm: 215.9, heightMm: 355.6 },
  Tabloid: { label: "Tabloid (11 × 17 in)", widthMm: 279.4, heightMm: 431.8 },
};

// CSS 96 DPI: 1 inch = 96px, 1 mm = 96 / 25.4 px
export const MM_TO_PX = 96 / 25.4;
export const IN_TO_PX = 96;

export function toPx(value: number, unit: PrintUnit): number {
  return unit === "in" ? value * IN_TO_PX : value * MM_TO_PX;
}

export function getPaperDimensionsPx(settings: PrintSettings): {
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
} {
  let widthMm = 210;
  let heightMm = 297;

  if (settings.paperSize === "Custom") {
    widthMm =
      settings.unit === "in"
        ? settings.customWidth * 25.4
        : settings.customWidth;
    heightMm =
      settings.unit === "in"
        ? settings.customHeight * 25.4
        : settings.customHeight;
  } else {
    const entry = PAPER_SIZES_MM[settings.paperSize] || PAPER_SIZES_MM.A4;
    widthMm = entry.widthMm;
    heightMm = entry.heightMm;
  }

  if (settings.orientation === "landscape") {
    [widthMm, heightMm] = [heightMm, widthMm];
  }

  return {
    widthMm: Math.round(widthMm * 100) / 100,
    heightMm: Math.round(heightMm * 100) / 100,
    widthPx: Math.round(widthMm * MM_TO_PX),
    heightPx: Math.round(heightMm * MM_TO_PX),
  };
}

export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  enabled: true,
  paperSize: "A4",
  customWidth: 210,
  customHeight: 297,
  unit: "mm",
  orientation: "portrait",
  margins: { top: 15, right: 15, bottom: 15, left: 15 },
  header: {
    enabled: true,
    text: "",
    showFormTitle: true,
    showLogo: true,
    alignment: "left",
    spacing: 8,
  },
  footer: {
    enabled: true,
    text: "",
    showTimestamp: false,
    alignment: "center",
    spacing: 8,
  },
  pageNumbering: {
    enabled: true,
    format: "page_x_of_y",
    position: "bottom_right",
  },
  scale: 100,
  pageBackground: "#ffffff",
  pageBorder: {
    enabled: false,
    color: "#1f2937",
    width: 1,
    style: "solid",
  },
  layout: {
    columns: 1,
    fieldSpacing: 12,
    sectionSpacing: 16,
    showQuestionNumbers: true,
    colorMode: "color",
  },
  defaultFieldStyle: {
    labelPosition: "top",
    borderStyle: "solid",
    borderThickness: 1,
    borderRadius: 2,
    fontSize: 11,
    labelFontWeight: "semibold",
    showRequired: true,
    answerSpace: 8,
  },
  fields: {},
  printTheme: "classic-official",
};

export function mergePrintSettings(
  raw?: Partial<PrintSettings> | Record<string, unknown> | null,
): PrintSettings {
  const r = (raw || {}) as Partial<PrintSettings>;
  return {
    ...DEFAULT_PRINT_SETTINGS,
    ...r,
    margins: {
      ...DEFAULT_PRINT_SETTINGS.margins,
      ...(r.margins || {}),
    },
    header: {
      ...DEFAULT_PRINT_SETTINGS.header,
      ...(r.header || {}),
    },
    footer: {
      ...DEFAULT_PRINT_SETTINGS.footer,
      ...(r.footer || {}),
    },
    pageNumbering: {
      ...DEFAULT_PRINT_SETTINGS.pageNumbering,
      ...(r.pageNumbering || {}),
    },
    pageBorder: {
      ...DEFAULT_PRINT_SETTINGS.pageBorder,
      ...(r.pageBorder || {}),
    },
    layout: {
      ...DEFAULT_PRINT_SETTINGS.layout,
      ...(r.layout || {}),
    },
    defaultFieldStyle: {
      ...DEFAULT_PRINT_SETTINGS.defaultFieldStyle,
      ...(r.defaultFieldStyle || {}),
    },
    fields: {
      ...(r.fields || {}),
    },
  };
}
