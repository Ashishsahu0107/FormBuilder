import { Router, Response } from "express";
import { z } from "zod";
import { Parser } from "json2csv";
import * as XLSX from "xlsx";
import PDFDocument from "pdfkit";
import {
  authenticate,
  authorize,
  AuthRequest,
} from "@/middleware/auth.middleware";
import { AuditLog } from "@/models/AuditLog.model";
import { Form } from "@/models/Form.model";
import { PlatformSettings } from "@/models/PlatformSettings.model";
import { sendSuccess, sendError, sendPaginated } from "@/utils/response";
import { escapeRegex, sanitizeSpreadsheetCell } from "@/utils/sanitize";
import { recordAuditEvent } from "@/utils/audit-logger";

const router = Router();

async function buildAuditScopeQuery(req: AuthRequest) {
  const query: Record<string, unknown> = {};
  const isAdmin =
    req.user!.role === "SUPER_ADMIN" || req.user!.role === "ADMIN";

  if (!isAdmin) {
    const ownedForms = await Form.find({
      createdBy: req.user!.id,
      deletedAt: null,
    })
      .select("_id")
      .lean();
    const ownedFormIds = ownedForms.map((f) => String(f._id));
    query.$or = [
      { userId: req.user!.id },
      ...(ownedFormIds.length > 0 ? [{ formId: { $in: ownedFormIds } }] : []),
    ];
  }

  if (req.query.includeArchived !== "true") {
    query.archived = { $ne: true };
  }
  if (typeof req.query.userId === "string" && req.query.userId.trim()) {
    query.userId = req.query.userId.trim();
  }
  if (
    typeof req.query.module === "string" &&
    req.query.module !== "ALL" &&
    req.query.module.trim()
  ) {
    query.module = req.query.module.trim();
  }
  if (typeof req.query.action === "string" && req.query.action.trim()) {
    query.action = {
      $regex: escapeRegex(req.query.action.trim()),
      $options: "i",
    };
  }
  if (
    typeof req.query.formId === "string" &&
    req.query.formId !== "ALL" &&
    req.query.formId.trim()
  ) {
    query.formId = req.query.formId.trim();
  }
  if (
    typeof req.query.status === "string" &&
    (req.query.status === "success" || req.query.status === "failure")
  ) {
    query.status = req.query.status;
  }
  if (
    typeof req.query.severity === "string" &&
    ["info", "warning", "critical"].includes(req.query.severity)
  ) {
    query.severity = req.query.severity;
  }
  if (typeof req.query.startDate === "string" && req.query.startDate) {
    const start = new Date(req.query.startDate);
    if (!Number.isNaN(start.getTime())) {
      query.createdAt = { ...(query.createdAt as any), $gte: start };
    }
  }
  if (typeof req.query.endDate === "string" && req.query.endDate) {
    const end = new Date(req.query.endDate);
    if (!Number.isNaN(end.getTime())) {
      query.createdAt = { ...(query.createdAt as any), $lte: end };
    }
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const rx = { $regex: escapeRegex(req.query.search.trim()), $options: "i" };
    const searchOr = [
      { action: rx },
      { description: rx },
      { resource: rx },
      { actorEmail: rx },
    ];
    if (query.$or) {
      query.$and = [{ $or: query.$or }, { $or: searchOr }];
      delete query.$or;
    } else {
      query.$or = searchOr;
    }
  }

  return query;
}

// GET /api/audit-logs
router.get("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const query = await buildAuditScopeQuery(req);

    const [items, total] = await Promise.all([
      AuditLog.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(query),
    ]);

    return sendPaginated(res, items, total, page, limit);
  } catch (error) {
    console.error("[GET /audit-logs]", error);
    return sendError(res, "Failed to load audit logs");
  }
});

// GET /api/audit-logs/alerts
router.get(
  "/alerts",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const baseQuery = await buildAuditScopeQuery(req);
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      const alertFilter: Record<string, unknown> = {
        ...baseQuery,
        createdAt: { $gte: weekAgo },
        severity: { $in: ["warning", "critical"] },
      };

      const [alerts, failedLogins24h, unauthorized24h, criticalAlerts7d] =
        await Promise.all([
          AuditLog.find(alertFilter)
            .sort({ createdAt: -1 })
            .limit(15)
            .lean(),
          AuditLog.countDocuments({
            ...baseQuery,
            action: "LOGIN_FAILED",
            createdAt: { $gte: dayAgo },
          }),
          AuditLog.countDocuments({
            ...baseQuery,
            action: "UNAUTHORIZED_ACCESS",
            createdAt: { $gte: dayAgo },
          }),
          AuditLog.countDocuments({
            ...baseQuery,
            severity: "critical",
            createdAt: { $gte: weekAgo },
          }),
        ]);

      return sendSuccess(res, {
        alerts,
        metrics: {
          failedLogins24h,
          unauthorized24h,
          criticalAlerts7d,
        },
      });
    } catch (error) {
      console.error("[GET /audit-logs/alerts]", error);
      return sendError(res, "Failed to load security alerts");
    }
  },
);

// GET /api/audit-logs/retention
router.get(
  "/retention",
  authenticate,
  async (_req: AuthRequest, res: Response) => {
    try {
      const doc = await PlatformSettings.findById("global").lean();
      const val = doc?.auditRetention;
      return sendSuccess(res, {
        retentionDays: Number(val?.retentionDays || 365),
        archiveAfterDays: Number(val?.archiveAfterDays || 90),
        autoArchiveEnabled: Boolean(val?.autoArchiveEnabled ?? true),
      });
    } catch {
      return sendError(res, "Failed to load retention policy");
    }
  },
);

const retentionSchema = z.object({
  retentionDays: z.number().min(30).max(3650),
  archiveAfterDays: z.number().min(7).max(1825),
  autoArchiveEnabled: z.boolean(),
});

// PATCH /api/audit-logs/retention
router.patch(
  "/retention",
  authenticate,
  authorize("SUPER_ADMIN", "ADMIN"),
  async (req: AuthRequest, res: Response) => {
    try {
      const parsed = retentionSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendError(
          res,
          parsed.error.issues[0]?.message || "Invalid retention policy",
          400,
        );
      }

      const prev = await PlatformSettings.findById("global").lean();
      await PlatformSettings.findOneAndUpdate(
        { _id: "global" },
        {
          $set: {
            auditRetention: parsed.data,
          },
        },
        { upsert: true, returnDocument: "after" },
      );

      await recordAuditEvent({
        userId: req.user!.id,
        actorEmail: req.user!.email,
        module: "admin",
        action: "RETENTION_POLICY_UPDATED",
        resource: "PlatformSettings",
        resourceId: "audit_retention",
        description: `Updated audit retention policy (${parsed.data.retentionDays}d retain, ${parsed.data.archiveAfterDays}d archive)`,
        before: (prev?.auditRetention as Record<string, unknown>) || null,
        after: parsed.data,
        req,
      });

      return sendSuccess(res, parsed.data, "Retention policy updated");
    } catch {
      return sendError(res, "Failed to update retention policy");
    }
  },
);

// POST /api/audit-logs/archive
router.post(
  "/archive",
  authenticate,
  authorize("SUPER_ADMIN", "ADMIN"),
  async (req: AuthRequest, res: Response) => {
    try {
      const doc = await PlatformSettings.findById("global").lean();
      const archiveAfterDays = Number(
        doc?.auditRetention?.archiveAfterDays || 90,
      );
      const cutoff = new Date(
        Date.now() - archiveAfterDays * 24 * 60 * 60 * 1000,
      );

      const result = await AuditLog.updateMany(
        { createdAt: { $lte: cutoff }, archived: { $ne: true } },
        { $set: { archived: true } },
      );

      await recordAuditEvent({
        userId: req.user!.id,
        actorEmail: req.user!.email,
        module: "admin",
        action: "AUDIT_LOGS_ARCHIVED",
        resource: "AuditLog",
        description: `Archived ${result.modifiedCount} audit logs older than ${archiveAfterDays} days`,
        details: { archivedCount: result.modifiedCount, archiveAfterDays },
        req,
      });

      return sendSuccess(
        res,
        { archivedCount: result.modifiedCount },
        "Archival completed",
      );
    } catch {
      return sendError(res, "Failed to archive audit logs");
    }
  },
);

// GET /api/audit-logs/export?format=csv|xlsx|pdf
router.get(
  "/export",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const format = String(req.query.format || "csv").toLowerCase();
      const query = await buildAuditScopeQuery(req);
      const logs = await AuditLog.find(query)
        .sort({ createdAt: -1 })
        .limit(2000)
        .lean();

      const rows = logs.map((l: any) => ({
        Timestamp: new Date(l.createdAt).toISOString(),
        Module: l.module || "forms",
        Action: l.action,
        Status: l.status || "success",
        Severity: l.severity || "info",
        Resource: l.resource,
        ResourceId: l.resourceId || "",
        ActorId: l.userId || "system",
        Description: l.description || "",
        IPAddress: l.ipAddress || "",
      }));

      await recordAuditEvent({
        userId: req.user!.id,
        actorEmail: req.user!.email,
        module: "data_transfer",
        action: "AUDIT_REPORT_EXPORTED",
        resource: "AuditLog",
        description: `Exported ${rows.length} audit logs as ${format.toUpperCase()}`,
        details: { format, count: rows.length },
        req,
      });

      if (format === "xlsx") {
        const safeRows = rows.map((r) =>
          Object.fromEntries(
            Object.entries(r).map(([k, v]) => [k, sanitizeSpreadsheetCell(v)]),
          ),
        );
        const ws = XLSX.utils.json_to_sheet(safeRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Audit Trail");
        const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
        res.setHeader(
          "Content-Type",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="audit-trail-report.xlsx"',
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
          .text("FormFlow Audit Trail Report");
        doc
          .font("Helvetica")
          .fontSize(9)
          .fillColor("#6b7280")
          .text(
            `Generated: ${new Date().toLocaleString()}  |  Records: ${rows.length}`,
          );
        doc.moveDown(1);

        for (const r of rows.slice(0, 200)) {
          doc
            .font("Helvetica-Bold")
            .fontSize(9.5)
            .fillColor("#111827")
            .text(`[${r.Severity.toUpperCase()}] ${r.Action} (${r.Module})`);
          doc
            .font("Helvetica")
            .fontSize(8.5)
            .fillColor("#374151")
            .text(
              `${r.Timestamp}  |  Actor: ${r.ActorId}  |  Status: ${r.Status}`,
            );
          if (r.Description) {
            doc.text(`  ${r.Description}`);
          }
          doc.moveDown(0.35);
        }

        const pdfBuffer = await new Promise<Buffer>((resolve) => {
          doc.on("end", () => resolve(Buffer.concat(chunks)));
          doc.end();
        });

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="audit-trail-report.pdf"',
        );
        return res.send(pdfBuffer);
      }

      const safeCsv = rows.map((r) =>
        Object.fromEntries(
          Object.entries(r).map(([k, v]) => [k, sanitizeSpreadsheetCell(v)]),
        ),
      );
      const csv = rows.length > 0 ? new Parser().parse(safeCsv) : "";
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="audit-trail-report.csv"',
      );
      return res.send(csv);
    } catch (error) {
      console.error("[GET /audit-logs/export]", error);
      return sendError(res, "Failed to export audit logs");
    }
  },
);

// Append-only enforcement: prevent modification or deletion of individual audit records
async function blockAuditMutation(req: AuthRequest, res: Response) {
  await recordAuditEvent({
    userId: req.user?.id,
    actorEmail: req.user?.email,
    module: "security",
    action: "UNAUTHORIZED_ACCESS",
    resource: "AuditLog",
    resourceId: String(req.params.id),
    description: `Attempted to ${req.method} immutable audit log ${req.params.id}`,
    status: "failure",
    severity: "critical",
    req,
  });
  return sendError(
    res,
    "Audit logs are append-only and cannot be modified or deleted.",
    403,
  );
}

router.patch("/:id", authenticate, blockAuditMutation);
router.put("/:id", authenticate, blockAuditMutation);
router.delete("/:id", authenticate, blockAuditMutation);

export default router;
