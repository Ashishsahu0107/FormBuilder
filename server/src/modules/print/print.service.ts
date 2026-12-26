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

function getDefaultStyleForFieldType(type: string): string {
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

  if (field.type === "repeater") {
    const rows = fieldCfg.tableRows || 4;
    return labelH + (rows + 1) * 20 + answerSpace;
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
      const cfg = {
        ...settings.defaultFieldStyle,
        ...(settings.fields?.[field.id] || {}),
      };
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

function findUnicodeFontPath(): string | null {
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

function formatAnswerText(val: unknown): string {
  if (val === undefined || val === null) return "";
  if (Array.isArray(val)) return val.map((v) => String(v)).join(", ");
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

export async function generateFormPdfBuffer(params: {
  formTitle: string;
  formDescription?: string;
  schema: any;
  printSettings: PrintSettingsInput;
  mode: "blank" | "filled";
  answers?: Record<string, unknown>;
  submissionMeta?: {
    id?: string;
    submittedAt?: string | Date;
    respondentEmail?: string;
    respondentName?: string;
  };
}): Promise<{ buffer: Buffer; pageCount: number }> {
  const {
    formTitle,
    formDescription,
    schema,
    printSettings,
    mode,
    answers = {},
    submissionMeta,
  } = params;

  const dims = getPaperDimensionsPt(printSettings);
  const mTop = unitToPt(printSettings.margins.top, printSettings.unit);
  const mRight = unitToPt(printSettings.margins.right, printSettings.unit);
  const mBottom = unitToPt(printSettings.margins.bottom, printSettings.unit);
  const mLeft = unitToPt(printSettings.margins.left, printSettings.unit);

  const doc = new PDFDocument({
    size: [dims.widthPt, dims.heightPt],
    margins: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
    bufferPages: true,
    info: {
      Title: formTitle || "Printable Form",
      Creator: "FormBuilder Print Engine",
    },
  });

  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  const fontPath = findUnicodeFontPath();
  let baseFont = "Helvetica";
  let boldFont = "Helvetica-Bold";
  if (fontPath) {
    try {
      doc.registerFont("UnicodeRegular", fontPath);
      baseFont = "UnicodeRegular";
      // Use Helvetica-Bold if no separate bold TTF, or UnicodeRegular
      const dir = path.dirname(fontPath);
      const boldCandidate = path.join(dir, "NirmalaB.ttf");
      if (fs.existsSync(boldCandidate)) {
        doc.registerFont("UnicodeBold", boldCandidate);
        boldFont = "UnicodeBold";
      } else {
        boldFont = "UnicodeRegular";
      }
    } catch {
      baseFont = "Helvetica";
      boldFont = "Helvetica-Bold";
    }
  }

  const contentWidth = Math.max(100, dims.widthPt - mLeft - mRight);
  const headerReserve = printSettings.header.enabled
    ? 44 + printSettings.header.spacing
    : 0;
  const footerReserve =
    printSettings.footer.enabled || printSettings.pageNumbering.enabled
      ? 28 + printSettings.footer.spacing
      : 0;
  const maxBodyY = dims.heightPt - mBottom - footerReserve;

  const isGrayscale = printSettings.layout.colorMode === "grayscale";
  const primaryColor = isGrayscale ? "#111827" : "#1d4ed8";
  const textColor = "#111827";
  const mutedColor = "#6b7280";
  const lineColor = isGrayscale ? "#4b5563" : "#9ca3af";

  const drawPageChrome = () => {
    // Background
    if (
      printSettings.pageBackground &&
      printSettings.pageBackground.toLowerCase() !== "#ffffff"
    ) {
      doc.save();
      doc
        .rect(0, 0, dims.widthPt, dims.heightPt)
        .fill(printSettings.pageBackground);
      doc.restore();
    }

    // Page Border
    if (printSettings.pageBorder.enabled) {
      doc.save();
      doc
        .lineWidth(printSettings.pageBorder.width || 1)
        .strokeColor(
          isGrayscale ? "#111827" : printSettings.pageBorder.color || "#1f2937",
        );
      if (printSettings.pageBorder.style === "dashed") doc.dash(4, { space: 3 });
      if (printSettings.pageBorder.style === "dotted") doc.dash(1, { space: 2 });
      doc
        .rect(
          mLeft / 2,
          mTop / 2,
          dims.widthPt - mLeft,
          dims.heightPt - mTop,
        )
        .stroke();
      doc.undash();
      doc.restore();
    }

    // Header
    if (printSettings.header.enabled) {
      doc.save();
      const align = printSettings.header.alignment || "left";
      if (printSettings.header.showFormTitle) {
        doc
          .font(boldFont)
          .fontSize(15)
          .fillColor(textColor)
          .text(formTitle || "Untitled Form", mLeft, mTop, {
            width: contentWidth,
            align,
          });
      }
      const subText =
        printSettings.header.text || formDescription || "";
      if (subText) {
        doc
          .font(baseFont)
          .fontSize(9)
          .fillColor(mutedColor)
          .text(subText, mLeft, mTop + 19, {
            width: contentWidth,
            align,
          });
      }
      doc
        .moveTo(mLeft, mTop + 36)
        .lineTo(mLeft + contentWidth, mTop + 36)
        .lineWidth(0.75)
        .strokeColor("#d1d5db")
        .stroke();
      doc.restore();
    }
  };

  drawPageChrome();
  let y = mTop + headerReserve;

  // Respondent metadata banner in filled mode if provided
  if (mode === "filled" && submissionMeta) {
    const metaParts = [
      submissionMeta.id ? `Submission: ${submissionMeta.id.slice(0, 8)}` : "",
      submissionMeta.respondentName || submissionMeta.respondentEmail
        ? `Respondent: ${submissionMeta.respondentName || submissionMeta.respondentEmail}`
        : "",
      submissionMeta.submittedAt
        ? `Date: ${new Date(submissionMeta.submittedAt).toLocaleString()}`
        : "",
    ].filter(Boolean);

    if (metaParts.length > 0) {
      doc.save();
      doc
        .roundedRect(mLeft, y, contentWidth, 22, 3)
        .fillAndStroke("#f3f4f6", "#e5e7eb");
      doc
        .font(baseFont)
        .fontSize(8)
        .fillColor("#374151")
        .text(metaParts.join("   |   "), mLeft + 8, y + 7, {
          width: contentWidth - 16,
        });
      doc.restore();
      y += 30;
    }
  }

  const ensureSpace = (neededPt: number) => {
    if (y + neededPt > maxBodyY) {
      doc.addPage({
        size: [dims.widthPt, dims.heightPt],
        margins: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
      });
      drawPageChrome();
      y = mTop + headerReserve;
    }
  };

  let questionNum = 0;

  for (const section of schema?.sections || []) {
    if (section.title) {
      ensureSpace(30);
      doc.save();
      doc
        .font(boldFont)
        .fontSize(11.5)
        .fillColor(primaryColor)
        .text(section.title, mLeft, y, { width: contentWidth });
      y += 16;
      if (section.description) {
        doc
          .font(baseFont)
          .fontSize(8.5)
          .fillColor(mutedColor)
          .text(section.description, mLeft, y, { width: contentWidth });
        y += 12;
      }
      doc
        .moveTo(mLeft, y)
        .lineTo(mLeft + contentWidth, y)
        .lineWidth(0.6)
        .strokeColor("#e5e7eb")
        .stroke();
      doc.restore();
      y += 8;
    }

    for (const field of section.fields || []) {
      const cfg = {
        ...printSettings.defaultFieldStyle,
        ...(printSettings.fields?.[field.id] || {}),
      };
      if (cfg.hideInPrint) continue;

      if (field.type === "page_break" || cfg.pageBreakBefore) {
        doc.addPage({
          size: [dims.widthPt, dims.heightPt],
          margins: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
        });
        drawPageChrome();
        y = mTop + headerReserve;
        if (field.type === "page_break") continue;
      }

      const estH = estimateFieldHeightPt(field, cfg, mode, answers);
      ensureSpace(estH);

      const style = cfg.style || getDefaultStyleForFieldType(field.type);
      const fontSize = cfg.fontSize || 10;
      const borderW = cfg.borderThickness || 0.8;
      const isLayoutField = [
        "heading",
        "paragraph",
        "divider",
        "spacer",
        "page_break",
      ].includes(field.type);

      if (!isLayoutField) questionNum += 1;

      if (field.type === "divider") {
        doc
          .moveTo(mLeft, y + 6)
          .lineTo(mLeft + contentWidth, y + 6)
          .lineWidth(0.8)
          .strokeColor("#d1d5db")
          .stroke();
        y += 16;
        continue;
      }

      if (field.type === "heading") {
        doc
          .font(boldFont)
          .fontSize(fontSize + 3)
          .fillColor(textColor)
          .text(field.label || "Heading", mLeft, y, { width: contentWidth });
        y += 22;
        continue;
      }

      if (field.type === "paragraph") {
        doc
          .font(baseFont)
          .fontSize(fontSize)
          .fillColor(mutedColor)
          .text(field.description || field.label || "", mLeft, y, {
            width: contentWidth,
          });
        y += 24;
        continue;
      }

      // Render field label
      const showNum =
        cfg.showNumber ?? printSettings.layout.showQuestionNumbers;
      const showReq = cfg.showRequired ?? true;
      const labelPrefix = showNum ? `${questionNum}. ` : "";
      const reqSuffix = showReq && field.required ? " *" : "";
      const fullLabel = `${labelPrefix}${field.label || field.name}${reqSuffix}`;

      let fieldX = mLeft;
      let fieldW = contentWidth;
      if (cfg.width === "half") fieldW = contentWidth * 0.48;
      else if (cfg.width === "third") fieldW = contentWidth * 0.31;
      else if (cfg.width === "quarter") fieldW = contentWidth * 0.23;
      else if (cfg.width === "custom" && cfg.customWidthPct) {
        fieldW = (contentWidth * cfg.customWidthPct) / 100;
      }

      if (cfg.labelPosition !== "hidden") {
        doc
          .font(
            cfg.labelFontWeight === "normal" ? baseFont : boldFont,
          )
          .fontSize(fontSize)
          .fillColor(textColor)
          .text(fullLabel, fieldX, y, { width: fieldW });
        y += fontSize + 5;
      }

      const rawVal = mode === "filled" ? answers[field.id] : undefined;
      const answerStr = formatAnswerText(rawVal);

      // Render answer area by field type / style
      if (
        field.type === "radio" ||
        field.type === "checkbox" ||
        field.type === "yesno" ||
        field.type === "select" ||
        field.type === "multiselect"
      ) {
        const opts: { label: string; value: string }[] =
          field.type === "yesno"
            ? [
                { label: "Yes", value: "yes" },
                { label: "No", value: "no" },
              ]
            : field.options || [];

        const selectedSet = new Set(
          Array.isArray(rawVal)
            ? rawVal.map(String)
            : rawVal !== undefined && rawVal !== null
              ? [String(rawVal)]
              : [],
        );

        const isHorizontal =
          style === "horizontal" || style === "inline" || field.type === "yesno";

        if (isHorizontal) {
          let ox = fieldX;
          for (const opt of opts) {
            const isChecked =
              mode === "filled" &&
              (selectedSet.has(opt.value) || selectedSet.has(opt.label));
            const isCircle = field.type === "radio" || style === "circles";
            doc.save();
            doc.lineWidth(0.8).strokeColor(lineColor);
            if (isCircle) {
              doc.circle(ox + 5, y + 5, 4.5).stroke();
              if (isChecked) doc.circle(ox + 5, y + 5, 2.3).fill(primaryColor);
            } else {
              doc.rect(ox, y + 1, 9, 9).stroke();
              if (isChecked) {
                doc.rect(ox + 2, y + 3, 5, 5).fill(primaryColor);
              }
            }
            doc.restore();
            doc
              .font(baseFont)
              .fontSize(fontSize - 0.5)
              .fillColor(textColor)
              .text(opt.label, ox + 13, y + 1, { lineBreak: false });
            ox += Math.max(70, opt.label.length * 6 + 26);
          }
          y += 18;
        } else {
          for (const opt of opts) {
            ensureSpace(16);
            const isChecked =
              mode === "filled" &&
              (selectedSet.has(opt.value) || selectedSet.has(opt.label));
            const isCircle = field.type === "radio" || style === "circles";
            doc.save();
            doc.lineWidth(0.8).strokeColor(lineColor);
            if (isCircle) {
              doc.circle(fieldX + 5, y + 5, 4.5).stroke();
              if (isChecked) doc.circle(fieldX + 5, y + 5, 2.3).fill(primaryColor);
            } else {
              doc.rect(fieldX, y + 1, 9, 9).stroke();
              if (isChecked) doc.rect(fieldX + 2, y + 3, 5, 5).fill(primaryColor);
            }
            doc.restore();
            doc
              .font(baseFont)
              .fontSize(fontSize - 0.5)
              .fillColor(textColor)
              .text(opt.label, fieldX + 14, y + 1, { width: fieldW - 16 });
            y += 15;
          }
        }
      } else if (
        style === "char_boxes" ||
        style === "digit_boxes" ||
        style === "ddmmyyyy"
      ) {
        const boxCount =
          style === "ddmmyyyy" ? 8 : style === "digit_boxes" ? 10 : 14;
        const bw = cfg.boxWidth || 16;
        const bh = cfg.boxHeight || 20;
        const chars = answerStr.replace(/[^a-zA-Z0-9]/g, "").split("");
        let bx = fieldX;
        for (let i = 0; i < boxCount; i++) {
          if (style === "ddmmyyyy" && (i === 2 || i === 4)) {
            doc
              .font(boldFont)
              .fontSize(11)
              .fillColor(mutedColor)
              .text("/", bx + 1, y + 4, { lineBreak: false });
            bx += 8;
          }
          doc
            .lineWidth(borderW)
            .strokeColor(lineColor)
            .rect(bx, y, bw, bh)
            .stroke();
          if (mode === "filled" && chars[i]) {
            doc
              .font(boldFont)
              .fontSize(10)
              .fillColor(textColor)
              .text(chars[i], bx + 4, y + 5, { lineBreak: false });
          }
          bx += bw + 3;
        }
        y += bh + 6;
      } else if (field.type === "signature") {
        const sigH = 48;
        if (style === "signature_box" || style === "signature_date") {
          doc
            .lineWidth(borderW)
            .strokeColor(lineColor)
            .rect(fieldX, y, Math.min(fieldW, 240), sigH)
            .stroke();
        } else {
          doc
            .moveTo(fieldX, y + sigH - 8)
            .lineTo(fieldX + Math.min(fieldW, 220), y + sigH - 8)
            .lineWidth(borderW)
            .strokeColor(lineColor)
            .stroke();
        }
        if (mode === "filled" && answerStr) {
          if (answerStr.startsWith("data:image/")) {
            try {
              const base64Data = answerStr.split(",")[1];
              if (base64Data) {
                doc.image(Buffer.from(base64Data, "base64"), fieldX + 6, y + 4, {
                  fit: [180, sigH - 12],
                });
              }
            } catch {
              doc
                .font(baseFont)
                .fontSize(9)
                .text("[Signed]", fieldX + 8, y + 18);
            }
          } else {
            doc
              .font(baseFont)
              .fontSize(10)
              .fillColor(textColor)
              .text(answerStr, fieldX + 8, y + 18);
          }
        } else {
          doc
            .font(baseFont)
            .fontSize(7.5)
            .fillColor(mutedColor)
            .text("Authorized Signature", fieldX, y + sigH - 5);
        }
        y += sigH + 8;
      } else if (field.type === "rating") {
        const count = 5;
        const selectedRating = Number(rawVal) || 0;
        let rx = fieldX;
        for (let i = 1; i <= count; i++) {
          const isActive = mode === "filled" && i <= selectedRating;
          doc
            .lineWidth(0.8)
            .strokeColor(isActive ? primaryColor : lineColor)
            .circle(rx + 8, y + 8, 8)
            .stroke();
          if (isActive) {
            doc.circle(rx + 8, y + 8, 7.5).fill(primaryColor);
          }
          doc
            .font(boldFont)
            .fontSize(8.5)
            .fillColor(isActive ? "#ffffff" : textColor)
            .text(String(i), rx + 5.5, y + 4.5, { lineBreak: false });
          rx += 24;
        }
        y += 22;
      } else if (field.type === "repeater") {
        const rows = cfg.tableRows || 4;
        const cols = cfg.tableCols || 3;
        const colW = fieldW / cols;
        const rowH = 18;
        for (let r = 0; r <= rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cx = fieldX + c * colW;
            const cy = y + r * rowH;
            doc.save();
            if (r === 0) {
              doc.rect(cx, cy, colW, rowH).fillAndStroke("#f3f4f6", lineColor);
              doc
                .font(boldFont)
                .fontSize(8)
                .fillColor(textColor)
                .text(`Column ${c + 1}`, cx + 4, cy + 5, {
                  width: colW - 8,
                  lineBreak: false,
                });
            } else {
              doc
                .lineWidth(borderW)
                .strokeColor(lineColor)
                .rect(cx, cy, colW, rowH)
                .stroke();
            }
            doc.restore();
          }
        }
        y += (rows + 1) * rowH + 6;
      } else if (
        style === "box" ||
        style === "large_box" ||
        style === "small_box" ||
        style === "blank_rectangle"
      ) {
        const boxH =
          cfg.height ||
          (style === "large_box" || style === "blank_rectangle" ? 56 : 24);
        const boxW = style === "small_box" ? Math.min(fieldW, 140) : fieldW;
        doc.save();
        doc.lineWidth(borderW).strokeColor(lineColor);
        if (cfg.borderStyle === "dashed") doc.dash(4, { space: 3 });
        if (cfg.borderStyle === "dotted") doc.dash(1, { space: 2 });
        doc
          .roundedRect(fieldX, y, boxW, boxH, cfg.borderRadius || 2)
          .stroke();
        doc.undash();
        doc.restore();
        if (mode === "filled" && answerStr) {
          doc
            .font(baseFont)
            .fontSize(fontSize)
            .fillColor(textColor)
            .text(answerStr, fieldX + 6, y + 6, {
              width: boxW - 12,
              height: boxH - 10,
            });
        }
        y += boxH + 6;
      } else {
        // Underline / Ruled / Dotted lines
        const lines =
          cfg.lines ||
          (field.type === "textarea" || field.type === "address" ? 3 : 1);
        const lineGap = cfg.lineSpacing || 16;
        if (mode === "filled" && answerStr) {
          doc
            .font(baseFont)
            .fontSize(fontSize)
            .fillColor(textColor)
            .text(answerStr, fieldX + 2, y + 1, { width: fieldW - 4 });
        }
        for (let l = 0; l < lines; l++) {
          const ly = y + (l + 1) * lineGap - 3;
          doc.save();
          doc.lineWidth(borderW).strokeColor(lineColor);
          if (style === "dotted" || cfg.borderStyle === "dotted") {
            doc.dash(1.5, { space: 2.5 });
          } else if (cfg.borderStyle === "dashed") {
            doc.dash(4, { space: 3 });
          }
          doc.moveTo(fieldX, ly).lineTo(fieldX + fieldW, ly).stroke();
          doc.undash();
          doc.restore();
        }
        y += lines * lineGap + 4;
      }

      y += printSettings.layout.fieldSpacing * 0.6;

      if (cfg.pageBreakAfter) {
        doc.addPage({
          size: [dims.widthPt, dims.heightPt],
          margins: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
        });
        drawPageChrome();
        y = mTop + headerReserve;
      }
    }
  }

  // Render footers & page numbers across all buffered pages
  const range = doc.bufferedPageRange();
  const totalPages = range.count;
  for (let i = range.start; i < range.start + totalPages; i++) {
    doc.switchToPage(i);
    const pageNum = i - range.start + 1;
    const footerY = dims.heightPt - mBottom - 16;

    if (printSettings.footer.enabled) {
      const footerParts = [
        printSettings.footer.text || "",
        printSettings.footer.showTimestamp
          ? new Date().toLocaleDateString()
          : "",
      ].filter(Boolean);

      if (footerParts.length > 0) {
        doc
          .font(baseFont)
          .fontSize(8)
          .fillColor(mutedColor)
          .text(footerParts.join("  •  "), mLeft, footerY, {
            width: contentWidth,
            align: printSettings.footer.alignment || "center",
          });
      }
    }

    if (printSettings.pageNumbering.enabled) {
      const label =
        printSettings.pageNumbering.format === "page_x"
          ? `Page ${pageNum}`
          : printSettings.pageNumbering.format === "x_slash_y"
            ? `${pageNum} / ${totalPages}`
            : `Page ${pageNum} of ${totalPages}`;
      const posAlign =
        printSettings.pageNumbering.position === "bottom_left"
          ? "left"
          : printSettings.pageNumbering.position === "bottom_center"
            ? "center"
            : "right";

      doc
        .font(baseFont)
        .fontSize(8)
        .fillColor(mutedColor)
        .text(label, mLeft, footerY, {
          width: contentWidth,
          align: posAlign,
        });
    }
  }

  return await new Promise<{ buffer: Buffer; pageCount: number }>((resolve) => {
    doc.on("end", () => {
      resolve({ buffer: Buffer.concat(chunks), pageCount: totalPages });
    });
    doc.end();
  });
}
