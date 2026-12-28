import { Router, Response } from "express";
import { Parser } from "json2csv";
import * as XLSX from "xlsx";
import PDFDocument from "pdfkit";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { Submission } from "@/models/Submission.model";
import { sendSuccess, sendError } from "@/utils/response";
import { sanitizeSpreadsheetCell } from "@/utils/sanitize";
import {
  computeOverviewAnalytics,
  getFormScopeQuery,
  overviewQuerySchema,
} from "./analytics.service";

const router = Router();

// GET /api/analytics/overview
router.get(
  "/overview",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const parsed = overviewQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return sendError(
          res,
          parsed.error.issues[0]?.message || "Invalid analytics filters",
          400,
        );
      }

      const data = await computeOverviewAnalytics(req.user!, parsed.data);
      return sendSuccess(res, data);
    } catch (error) {
      console.error("[GET /analytics/overview]", error);
      return sendError(res, "Failed to compute analytics overview");
    }
  },
);

// GET /api/analytics/forms/:id/fields
router.get(
  "/forms/:id/fields",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const formId = String(req.params.id);
      const scope = getFormScopeQuery(req.user!, formId);
      const form = await Form.findOne(scope).lean();
      if (!form) {
        return sendError(res, "Form not found or access denied", 404);
      }

      const version = form.currentVersionId
        ? await FormVersion.findById(form.currentVersionId).lean()
        : null;
      if (!version?.schema?.sections) {
        return sendSuccess(res, { formId, totalSubmissions: 0, fields: [] });
      }

      const subMatch: Record<string, unknown> = { formId };
      if (
        typeof req.query.status === "string" &&
        req.query.status !== "ALL"
      ) {
        subMatch.status = req.query.status;
      }
      if (typeof req.query.startDate === "string" && req.query.startDate) {
        const s = new Date(req.query.startDate);
        if (!Number.isNaN(s.getTime())) {
          subMatch.createdAt = { ...(subMatch.createdAt as any), $gte: s };
        }
      }
      if (typeof req.query.endDate === "string" && req.query.endDate) {
        const e = new Date(req.query.endDate);
        if (!Number.isNaN(e.getTime())) {
          subMatch.createdAt = { ...(subMatch.createdAt as any), $lte: e };
        }
      }

      const submissions = await Submission.find(subMatch)
        .select("data")
        .limit(5000)
        .lean();
      const totalSubmissions = submissions.length;

      const fieldAnalytics: any[] = [];
      for (const sec of version.schema.sections) {
        for (const f of sec.fields || []) {
          if (
            ["heading", "paragraph", "divider", "spacer", "page_break"].includes(
              f.type,
            )
          ) {
            continue;
          }

          const rawValues = submissions
            .map((s: any) => s.data?.[f.id])
            .filter((v) => v !== undefined && v !== null && v !== "");
          const responseCount = rawValues.length;
          const fillRate =
            totalSubmissions > 0
              ? Math.round((responseCount / totalSubmissions) * 1000) / 10
              : 0;

          if (
            [
              "radio",
              "select",
              "checkbox",
              "multiselect",
              "yesno",
              "toggle",
              "switch",
            ].includes(f.type)
          ) {
            const counts = new Map<string, number>();
            for (const v of rawValues) {
              const items = Array.isArray(v) ? v : [v];
              for (const item of items) {
                const k = String(item);
                counts.set(k, (counts.get(k) || 0) + 1);
              }
            }
            const breakdown = Array.from(counts.entries())
              .map(([label, count]) => ({
                label,
                count,
                percentage:
                  responseCount > 0
                    ? Math.round((count / responseCount) * 1000) / 10
                    : 0,
              }))
              .sort((a, b) => b.count - a.count);

            fieldAnalytics.push({
              fieldId: f.id,
              label: f.label || f.name,
              type: f.type,
              kind: "choice",
              responseCount,
              fillRate,
              breakdown,
            });
          } else if (
            ["number", "currency", "rating", "slider"].includes(f.type)
          ) {
            const nums = rawValues
              .map((v) => Number(v))
              .filter((n) => !Number.isNaN(n));
            const min = nums.length > 0 ? Math.min(...nums) : 0;
            const max = nums.length > 0 ? Math.max(...nums) : 0;
            const avg =
              nums.length > 0
                ? Math.round(
                    (nums.reduce((a, b) => a + b, 0) / nums.length) * 100,
                  ) / 100
                : 0;

            const freq = new Map<string, number>();
            for (const n of nums) {
              const k = String(n);
              freq.set(k, (freq.get(k) || 0) + 1);
            }
            const breakdown = Array.from(freq.entries())
              .map(([label, count]) => ({ label, count }))
              .sort((a, b) => Number(a.label) - Number(b.label));

            fieldAnalytics.push({
              fieldId: f.id,
              label: f.label || f.name,
              type: f.type,
              kind: "numeric",
              responseCount,
              fillRate,
              stats: { min, max, avg },
              breakdown,
            });
          } else if (["date", "dob", "datetime"].includes(f.type)) {
            const dateCounts = new Map<string, number>();
            for (const v of rawValues) {
              const d = new Date(String(v));
              const key = Number.isNaN(d.getTime())
                ? String(v).slice(0, 10)
                : d.toISOString().slice(0, 10);
              dateCounts.set(key, (dateCounts.get(key) || 0) + 1);
            }
            const breakdown = Array.from(dateCounts.entries())
              .map(([label, count]) => ({ label, count }))
              .sort((a, b) => a.label.localeCompare(b.label))
              .slice(-30);

            fieldAnalytics.push({
              fieldId: f.id,
              label: f.label || f.name,
              type: f.type,
              kind: "date",
              responseCount,
              fillRate,
              breakdown,
            });
          } else {
            const lengths = rawValues.map((v) => String(v).length);
            const avgLength =
              lengths.length > 0
                ? Math.round(
                    lengths.reduce((a, b) => a + b, 0) / lengths.length,
                  )
                : 0;
            fieldAnalytics.push({
              fieldId: f.id,
              label: f.label || f.name,
              type: f.type,
              kind: "text",
              responseCount,
              fillRate,
              avgLength,
            });
          }
        }
      }

      return sendSuccess(res, {
        formId,
        totalSubmissions,
        fields: fieldAnalytics,
      });
    } catch (error) {
      console.error("[GET /analytics/forms/:id/fields]", error);
      return sendError(res, "Failed to compute field analytics");
    }
  },
);

// GET /api/analytics/export?format=csv|xlsx|pdf
router.get(
  "/export",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const parsed = overviewQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return sendError(res, "Invalid export parameters", 400);
      }
      const format = String(req.query.format || "csv").toLowerCase();
      const report = await computeOverviewAnalytics(req.user!, parsed.data);

      const rows = report.formComparison.map((f) => ({
        FormTitle: f.title,
        Status: f.status,
        Views: f.views,
        UniqueVisitors: f.uniqueVisitors,
        Submissions: f.submissions,
        CompletionRatePct: f.completionRate,
        AvgCompletionTimeSec: f.avgCompletionTimeSec,
      }));

      if (format === "xlsx") {
        const safeRows = rows.map((r) =>
          Object.fromEntries(
            Object.entries(r).map(([k, v]) => [k, sanitizeSpreadsheetCell(v)]),
          ),
        );
        const ws = XLSX.utils.json_to_sheet(safeRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Analytics Report");
        const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
        res.setHeader(
          "Content-Type",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="analytics-report.xlsx"',
        );
        return res.send(buf);
      }

      if (format === "pdf") {
        const doc = new PDFDocument({ size: "A4", margin: 40 });
        const chunks: Buffer[] = [];
        doc.on("data", (c: Buffer) => chunks.push(c));

        doc
          .font("Helvetica-Bold")
          .fontSize(18)
          .text("FormFlow Analytics Report", { align: "left" });
        doc
          .font("Helvetica")
          .fontSize(9)
          .fillColor("#6b7280")
          .text(
            `Period: ${report.period.toUpperCase()}  |  Generated: ${new Date().toLocaleString()}`,
          );
        doc.moveDown(1);

        doc
          .font("Helvetica-Bold")
          .fontSize(12)
          .fillColor("#111827")
          .text("Summary Metrics");
        doc.moveDown(0.3);
        const s = report.summary;
        doc
          .font("Helvetica")
          .fontSize(10)
          .text(
            `Total Views: ${s.totalViews}   |   Unique Visitors: ${s.uniqueVisitors}   |   Total Submissions: ${s.totalSubmissions}`,
          );
        doc.text(
          `Completion Rate: ${s.completionRate}%   |   Abandonment Rate: ${s.abandonmentRate}%   |   Avg Completion Time: ${s.avgCompletionTimeSec}s`,
        );
        doc.moveDown(1);

        doc
          .font("Helvetica-Bold")
          .fontSize(12)
          .text("Form Performance Comparison");
        doc.moveDown(0.4);

        if (rows.length === 0) {
          doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor("#6b7280")
            .text("No form data available for the selected filters.");
        } else {
          for (const r of rows) {
            doc
              .font("Helvetica-Bold")
              .fontSize(10)
              .fillColor("#111827")
              .text(`${r.FormTitle} (${r.Status})`);
            doc
              .font("Helvetica")
              .fontSize(9)
              .fillColor("#374151")
              .text(
                `  Views: ${r.Views}  |  Unique: ${r.UniqueVisitors}  |  Submissions: ${r.Submissions}  |  Completion: ${r.CompletionRatePct}%  |  Avg Time: ${r.AvgCompletionTimeSec}s`,
              );
            doc.moveDown(0.35);
          }
        }

        const pdfBuffer = await new Promise<Buffer>((resolve) => {
          doc.on("end", () => resolve(Buffer.concat(chunks)));
          doc.end();
        });

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="analytics-report.pdf"',
        );
        return res.send(pdfBuffer);
      }

      const safeCsv = rows.map((r) =>
        Object.fromEntries(
          Object.entries(r).map(([k, v]) => [k, sanitizeSpreadsheetCell(v)]),
        ),
      );
      const csv = new Parser().parse(safeCsv);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="analytics-report.csv"',
      );
      return res.send(csv);
    } catch (error) {
      console.error("[GET /analytics/export]", error);
      return sendError(res, "Failed to export analytics report");
    }
  },
);

export default router;
