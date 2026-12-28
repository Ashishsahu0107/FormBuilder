import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";
import type { PrintSettingsInput } from "./print.schema";
import {
  decodeDataImage,
  estimateFieldHeightPt,
  findUnicodeFontPath,
  formatAnswerText,
  getDefaultStyleForFieldType,
  getPaperDimensionsPt,
  mergePrintSettings,
  resolveFieldPrintConfig,
  unitToPt,
  type PdfRenderItem,
} from "./print.layout";
import { renderPdfFieldInput } from "./print.field-renderer";

export {
  mergePrintSettings,
  unitToPt,
  getPaperDimensionsPt,
  estimateFieldHeightPt,
  computePaginatedLayout,
  type PdfRenderItem,
} from "./print.layout";

function renderSingleFormIntoPdfDoc(
  doc: InstanceType<typeof PDFDocument>,
  item: PdfRenderItem,
  printSettings: PrintSettingsInput,
  baseFont: string,
  boldFont: string,
  isFirstDocument: boolean,
) {
  const {
    formTitle,
    formDescription,
    schema,
    mode,
    answers = {},
    submissionMeta,
  } = item;

  const dims = getPaperDimensionsPt(printSettings);
  const mTop = unitToPt(printSettings.margins.top, printSettings.unit);
  const mRight = unitToPt(printSettings.margins.right, printSettings.unit);
  const mBottom = unitToPt(printSettings.margins.bottom, printSettings.unit);
  const mLeft = unitToPt(printSettings.margins.left, printSettings.unit);

  const contentWidth = Math.max(100, dims.widthPt - mLeft - mRight);
  const logoBuf = printSettings.header.showLogo
    ? decodeDataImage(schema?.settings?.logoUrl)
    : null;
  const headingSettings = schema?.settings?.headingSettings || {};
  const hasOrg = Boolean(headingSettings?.organization);
  const headerExtraH = (logoBuf ? 24 : 0) + (hasOrg ? 12 : 0);
  const headerReserve = printSettings.header.enabled
    ? 44 + headerExtraH + printSettings.header.spacing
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

    if (printSettings.header.enabled) {
      doc.save();
      const align =
        printSettings.header.alignment ||
        headingSettings?.alignment ||
        "left";
      let hy = mTop;

      if (logoBuf) {
        try {
          const logoW = 64;
          const logoX =
            align === "center"
              ? mLeft + (contentWidth - logoW) / 2
              : align === "right"
                ? mLeft + contentWidth - logoW
                : mLeft;
          doc.image(logoBuf, logoX, hy, { fit: [logoW, 22] });
          hy += 25;
        } catch {
          // ignore malformed logo image
        }
      }

      if (hasOrg) {
        doc
          .font(boldFont)
          .fontSize(8)
          .fillColor(primaryColor)
          .text(String(headingSettings.organization).toUpperCase(), mLeft, hy, {
            width: contentWidth,
            align,
          });
        hy += 11;
      }

      if (printSettings.header.showFormTitle) {
        doc
          .font(boldFont)
          .fontSize(15)
          .fillColor(textColor)
          .text(formTitle || "Untitled Form", mLeft, hy, {
            width: contentWidth,
            align,
          });
        hy += 19;
      }
      const subText =
        printSettings.header.text ||
        headingSettings?.subtitle ||
        formDescription ||
        "";
      if (subText) {
        doc
          .font(baseFont)
          .fontSize(9)
          .fillColor(mutedColor)
          .text(subText, mLeft, hy, {
            width: contentWidth,
            align,
          });
        hy += 14;
      }
      doc
        .moveTo(mLeft, Math.max(hy + 2, mTop + 36))
        .lineTo(mLeft + contentWidth, Math.max(hy + 2, mTop + 36))
        .lineWidth(0.75)
        .strokeColor("#d1d5db")
        .stroke();
      doc.restore();
    }
  };

  if (!isFirstDocument) {
    doc.addPage({
      size: [dims.widthPt, dims.heightPt],
      margins: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
    });
  }

  drawPageChrome();
  let y = mTop + headerReserve;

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

  const ensureSpace = (neededPt: number): boolean => {
    if (y + neededPt > maxBodyY) {
      doc.addPage({
        size: [dims.widthPt, dims.heightPt],
        margins: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
      });
      drawPageChrome();
      y = mTop + headerReserve;
      return true;
    }
    return false;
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
      const cfg = resolveFieldPrintConfig(field, printSettings);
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

      if (field.type === "spacer") {
        y += 18;
        continue;
      }

      const estH = estimateFieldHeightPt(field, cfg, mode, answers);
      ensureSpace(Math.min(estH, maxBodyY - mTop - headerReserve - 10));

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

      // Compute exact field box coordinates clamped to paper margins
      const xPct =
        typeof field.layout?.xPct === "number"
          ? Math.max(0, Math.min(85, field.layout.xPct))
          : 0;
      let fieldX = mLeft + (contentWidth * xPct) / 100;
      let fieldW = contentWidth - (fieldX - mLeft);

      if (cfg.width === "half") fieldW = contentWidth * 0.48;
      else if (cfg.width === "third") fieldW = contentWidth * 0.31;
      else if (cfg.width === "quarter") fieldW = contentWidth * 0.23;
      else if (cfg.width === "custom" && cfg.customWidthPct) {
        fieldW = (contentWidth * cfg.customWidthPct) / 100;
      } else if (typeof field.layout?.widthPct === "number") {
        fieldW = (contentWidth * Math.min(100, Math.max(15, field.layout.widthPct))) / 100;
      }

      // Clamp strictly within printable paper boundaries
      if (fieldX + fieldW > mLeft + contentWidth) {
        fieldW = Math.max(80, mLeft + contentWidth - fieldX);
      }

      // Render field label (top vs left vs hidden)
      const showNum =
        cfg.showNumber ?? printSettings.layout.showQuestionNumbers;
      const showReq = cfg.showRequired ?? true;
      const labelPrefix = showNum ? `${questionNum}. ` : "";
      const reqSuffix = showReq && field.required ? " *" : "";
      const fullLabel = `${labelPrefix}${field.label || field.name}${reqSuffix}`;

      if (cfg.labelPosition === "left" && fieldW > 180) {
        const labelColW = Math.min(150, fieldW * 0.34);
        doc
          .font(cfg.labelFontWeight === "normal" ? baseFont : boldFont)
          .fontSize(fontSize)
          .fillColor(textColor)
          .text(fullLabel, fieldX, y + 3, { width: labelColW - 8 });
        fieldX += labelColW;
        fieldW -= labelColW;
      } else if (cfg.labelPosition !== "hidden") {
        doc
          .font(cfg.labelFontWeight === "normal" ? baseFont : boldFont)
          .fontSize(fontSize)
          .fillColor(textColor)
          .text(fullLabel, fieldX, y, { width: fieldW });
        y += fontSize + 5;
      }

      const rawVal = mode === "filled" ? answers[field.id] : undefined;
      const answerStr = formatAnswerText(rawVal);

      y = renderPdfFieldInput({
        doc, field, cfg, mode, rawVal, answerStr, style, fontSize, borderW,
        fieldX, fieldW, y, baseFont, boldFont, primaryColor, textColor, mutedColor,
        lineColor, isGrayscale, printSettings, ensureSpace, decodeDataImage,
      });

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
  return generateBulkSubmissionsPdfBuffer({
    items: [params],
    printSettings: params.printSettings,
    documentTitle: params.formTitle || "Printable Form",
  });
}

export async function generateBulkSubmissionsPdfBuffer(params: {
  items: PdfRenderItem[];
  printSettings: PrintSettingsInput;
  documentTitle?: string;
}): Promise<{ buffer: Buffer; pageCount: number }> {
  const { items, printSettings, documentTitle } = params;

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
      Title: documentTitle || "Printable Form",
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

  items.forEach((item, index) => {
    renderSingleFormIntoPdfDoc(
      doc,
      item,
      printSettings,
      baseFont,
      boldFont,
      index === 0,
    );
  });

  const contentWidth = Math.max(100, dims.widthPt - mLeft - mRight);
  const mutedColor = "#6b7280";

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
