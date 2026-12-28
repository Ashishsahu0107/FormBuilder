import PDFDocument from "pdfkit";
import type { PrintSettingsInput } from "./print.schema";

export interface PdfFieldRenderCtx {
  doc: InstanceType<typeof PDFDocument>;
  field: any;
  cfg: any;
  mode: "blank" | "filled";
  rawVal: unknown;
  answerStr: string;
  style: string;
  fontSize: number;
  borderW: number;
  fieldX: number;
  fieldW: number;
  y: number;
  baseFont: string;
  boldFont: string;
  primaryColor: string;
  textColor: string;
  mutedColor: string;
  lineColor: string;
  isGrayscale: boolean;
  printSettings: PrintSettingsInput;
  ensureSpace: (neededPt: number) => boolean;
  decodeDataImage: (dataUri: unknown) => Buffer | null;
}

export function renderPdfFieldInput(ctx: PdfFieldRenderCtx): number {
  const {
    doc, field, cfg, mode, rawVal, answerStr, style, fontSize, borderW,
    fieldX, fieldW, baseFont, boldFont, primaryColor, textColor, mutedColor,
    lineColor, isGrayscale, printSettings, ensureSpace, decodeDataImage,
  } = ctx;
  let y = ctx.y;

      if (
        field.type === "radio" ||
        field.type === "checkbox" ||
        field.type === "yesno" ||
        field.type === "select" ||
        field.type === "multiselect" ||
        field.type === "toggle" ||
        field.type === "switch"
      ) {
        const opts: { label: string; value: string }[] =
          field.type === "yesno"
            ? [
                { label: "Yes", value: "yes" },
                { label: "No", value: "no" },
              ]
            : Array.isArray(field.options) && field.options.length > 0
              ? field.options
              : [{ label: field.label || "Yes", value: "true" }];

        const selectedSet = new Set(
          Array.isArray(rawVal)
            ? rawVal.map(String)
            : rawVal !== undefined && rawVal !== null
              ? [String(rawVal)]
              : [],
        );
        const isBoolChecked = mode === "filled" && rawVal === true;

        const isHorizontal =
          style === "horizontal" || style === "inline" || field.type === "yesno";

        if (isHorizontal) {
          let ox = fieldX;
          for (const opt of opts) {
            const isChecked =
              isBoolChecked ||
              (mode === "filled" &&
                (selectedSet.has(opt.value) || selectedSet.has(opt.label)));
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
              isBoolChecked ||
              (mode === "filled" &&
                (selectedSet.has(opt.value) || selectedSet.has(opt.label)));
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
        field.type === "image" ||
        field.type === "file" ||
        style === "attachment"
      ) {
        const boxH = cfg.height || 58;
        const boxW = Math.min(fieldW, 220);
        doc.save();
        doc
          .lineWidth(borderW)
          .strokeColor(lineColor)
          .dash(4, { space: 3 })
          .roundedRect(fieldX, y, boxW, boxH, 3)
          .stroke();
        doc.undash();
        doc.restore();

        const imgBuf = mode === "filled" ? decodeDataImage(rawVal) : null;
        if (imgBuf) {
          try {
            doc.image(imgBuf, fieldX + 4, y + 4, {
              fit: [boxW - 8, boxH - 8],
            });
          } catch {
            doc
              .font(baseFont)
              .fontSize(8.5)
              .fillColor(mutedColor)
              .text("[Image Attachment]", fieldX + 8, y + 22, {
                width: boxW - 16,
              });
          }
        } else if (mode === "filled" && answerStr) {
          const fileDisplay =
            typeof rawVal === "object" && rawVal !== null
              ? String(
                  (rawVal as any).name ||
                    (rawVal as any).filename ||
                    (rawVal as any).url ||
                    answerStr,
                )
              : answerStr;
          doc
            .font(baseFont)
            .fontSize(8.5)
            .fillColor(textColor)
            .text(`Attachment: ${fileDisplay}`, fieldX + 8, y + 20, {
              width: boxW - 16,
            });
        } else {
          doc
            .font(baseFont)
            .fontSize(8)
            .fillColor(mutedColor)
            .text(
              field.type === "image"
                ? "Photo / Image Placeholder"
                : "Document / Attachment Area",
              fieldX + 8,
              y + boxH / 2 - 5,
              { width: boxW - 16, align: "center" },
            );
        }
        y += boxH + 6;
      } else if (
        style === "char_boxes" ||
        style === "digit_boxes" ||
        style === "ddmmyyyy"
      ) {
        const maxFitBoxes = Math.max(4, Math.floor(fieldW / ((cfg.boxWidth || 16) + 3)));
        const boxCount = Math.min(
          maxFitBoxes,
          style === "ddmmyyyy" ? 8 : style === "digit_boxes" ? 10 : 14,
        );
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
          const sigBuf = decodeDataImage(answerStr);
          if (sigBuf) {
            try {
              doc.image(sigBuf, fieldX + 6, y + 4, {
                fit: [180, sigH - 12],
              });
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
      } else if (
        field.type === "repeater" ||
        field.type === "table" ||
        style === "table_bordered" ||
        style === "table_grid"
      ) {
        const tCfg = field.tableConfig || {};
        const tableCols =
          Array.isArray(tCfg.columns) && tCfg.columns.length > 0
            ? tCfg.columns
            : Array.from({ length: cfg.tableCols || 3 }).map((_, idx) => ({
                id: `col_${idx + 1}`,
                name: `col_${idx + 1}`,
                label: `Column ${idx + 1}`,
                type: "text",
              }));

        const rawRows =
          mode === "filled" && Array.isArray(rawVal)
            ? (rawVal as Record<string, unknown>[])
            : [];
        const rows =
          mode === "filled" && rawRows.length > 0
            ? rawRows.length
            : cfg.tableRows ||
              (tCfg.rowMode === "fixed"
                ? tCfg.fixedRows || 3
                : Math.max(tCfg.minRows || 3, 3));
        const cols = tableCols.length;
        const colW = fieldW / cols;
        const rowH = Math.max(
          18,
          Math.min(48, (cfg.height || tCfg.rowHeight || 24) * 0.72),
        );
        const showHeader = tCfg.showHeader ?? true;

        const drawTableHeader = () => {
          if (!showHeader) return;
          ensureSpace(rowH);
          for (let c = 0; c < cols; c++) {
            const cx = fieldX + c * colW;
            doc.save();
            doc.rect(cx, y, colW, rowH).fillAndStroke("#f3f4f6", lineColor);
            doc
              .font(boldFont)
              .fontSize(8)
              .fillColor(textColor)
              .text(String(tableCols[c].label || `Col ${c + 1}`), cx + 4, y + 5, {
                width: colW - 8,
                lineBreak: false,
              });
            doc.restore();
          }
          y += rowH;
        };

        drawTableHeader();

        for (let r = 0; r < rows; r++) {
          const wrapped = ensureSpace(rowH);
          if (wrapped) {
            drawTableHeader();
          }
          const rowObj = rawRows[r] || {};
          for (let c = 0; c < cols; c++) {
            const cx = fieldX + c * colW;
            const colDef = tableCols[c];
            const colKey = colDef.name || colDef.id;
            const cellVal = mode === "filled" ? rowObj[colKey] : undefined;
            const cellStr =
              colDef.type === "checkbox"
                ? mode === "filled"
                  ? cellVal
                    ? "[x]"
                    : "[ ]"
                  : "[ ]"
                : cellVal !== undefined && cellVal !== null
                  ? String(cellVal)
                  : "";
            doc.save();
            doc
              .lineWidth(borderW)
              .strokeColor(lineColor)
              .rect(cx, y, colW, rowH)
              .stroke();
            if (cellStr) {
              doc
                .font(baseFont)
                .fontSize(8)
                .fillColor(textColor)
                .text(cellStr, cx + 4, y + 5, {
                  width: colW - 8,
                  height: rowH - 6,
                });
            }
            doc.restore();
          }
          y += rowH;
        }
        y += 6;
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

  return y;
}
