import { Router, Response } from "express";
import crypto from "crypto";
import QRCode from "qrcode";
import PDFDocument from "pdfkit";
import { z } from "zod";
import { Parser } from "json2csv";
import { Form } from "@/models/Form.model";
import { FormSchedule } from "@/models/FormSchedule.model";
import { PrintHistory } from "@/models/PrintHistory.model";
import { User } from "@/models/User.model";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { config } from "@/config";
import { sendSuccess, sendError } from "@/utils/response";
import { escapeRegex, sanitizeSpreadsheetCell } from "@/utils/sanitize";
import { dispatchFormLifecycleWebhook } from "@/utils/automation-dispatcher";
import { processDueSchedules } from "@/workers/scheduler.worker";

const router = Router();

async function verifyFormAccess(req: AuthRequest, formId: string) {
  const form = await Form.findOne({ _id: formId, deletedAt: null });
  if (!form) return { error: "Form not found", status: 404 as const };
  const isPrivileged =
    req.user!.role === "ADMIN" || req.user!.role === "SUPER_ADMIN";
  const isOwner = String(form.createdBy) === req.user!.id;
  if (!isPrivileged && !isOwner) {
    return { error: "Unauthorized to access this form", status: 403 as const };
  }
  return { form };
}

function buildQrPublicUrl(form: any): string {
  const slug = form.slug || form.publicId || String(form._id);
  const token = form.qrSettings?.token || "";
  const base = `${config.clientUrl.replace(/\/$/, "")}/f/${slug}`;
  return token ? `${base}?qr=${encodeURIComponent(token)}` : `${base}?qr=1`;
}

// ==========================================
// 1. QR CODE FORM ACCESS
// ==========================================
router.get(
  "/forms/:id/qr",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const form = access.form;
      if (!form.qrSettings?.token) {
        form.qrSettings = {
          enabled: form.qrSettings?.enabled ?? true,
          token: crypto.randomBytes(8).toString("hex"),
          scanCount: form.qrSettings?.scanCount || 0,
          lastScannedAt: form.qrSettings?.lastScannedAt,
        };
        await form.save();
      }

      const qrUrl = buildQrPublicUrl(form);
      const svg = await QRCode.toString(qrUrl, { type: "svg", margin: 1 });

      return sendSuccess(res, {
        enabled: form.qrSettings.enabled,
        token: form.qrSettings.token,
        scanCount: form.qrSettings.scanCount || 0,
        lastScannedAt: form.qrSettings.lastScannedAt || null,
        publicUrl: qrUrl,
        svg,
      });
    } catch (error) {
      console.error("[GET /forms/:id/qr]", error);
      return sendError(res, "Failed to load QR settings");
    }
  },
);

router.patch(
  "/forms/:id/qr",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const form = access.form;
      const current = form.qrSettings || {
        enabled: true,
        token: crypto.randomBytes(8).toString("hex"),
        scanCount: 0,
      };

      if (typeof req.body?.enabled === "boolean") {
        current.enabled = req.body.enabled;
      }
      if (req.body?.regenerate === true) {
        current.token = crypto.randomBytes(8).toString("hex");
      }

      form.qrSettings = current;
      form.markModified("qrSettings");
      await form.save();

      const qrUrl = buildQrPublicUrl(form);
      const svg = await QRCode.toString(qrUrl, { type: "svg", margin: 1 });

      return sendSuccess(res, {
        enabled: current.enabled,
        token: current.token,
        scanCount: current.scanCount || 0,
        lastScannedAt: current.lastScannedAt || null,
        publicUrl: qrUrl,
        svg,
      });
    } catch (error) {
      console.error("[PATCH /forms/:id/qr]", error);
      return sendError(res, "Failed to update QR settings");
    }
  },
);

router.get(
  "/forms/:id/qr/download",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const form = access.form;
      const format = String(req.query.format || "png").toLowerCase();
      const qrUrl = buildQrPublicUrl(form);
      const safeSlug = (form.slug || "form").replace(/[^a-zA-Z0-9_-]/g, "_");

      if (format === "svg") {
        const svg = await QRCode.toString(qrUrl, { type: "svg", margin: 2, width: 360 });
        res.setHeader("Content-Type", "image/svg+xml");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${safeSlug}-qr.svg"`,
        );
        return res.send(svg);
      }

      if (format === "pdf") {
        const pngBuffer = await QRCode.toBuffer(qrUrl, { margin: 2, width: 420 });
        const doc = new PDFDocument({ size: "A4", margin: 50 });
        const chunks: Buffer[] = [];
        doc.on("data", (c: Buffer) => chunks.push(c));
        doc.fontSize(20).text(form.title || "Form QR Code", { align: "center" });
        doc.moveDown(0.5);
        doc
          .fontSize(10)
          .fillColor("#6b7280")
          .text("Scan this QR code to open and fill the form", {
            align: "center",
          });
        doc.moveDown(1.5);
        doc.image(pngBuffer, (doc.page.width - 260) / 2, doc.y, {
          width: 260,
          height: 260,
        });
        doc.moveDown(15);
        doc
          .fontSize(9)
          .fillColor("#374151")
          .text(qrUrl, { align: "center" });

        const pdfBuffer = await new Promise<Buffer>((resolve) => {
          doc.on("end", () => resolve(Buffer.concat(chunks)));
          doc.end();
        });

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${safeSlug}-qr.pdf"`,
        );
        return res.send(pdfBuffer);
      }

      const pngBuffer = await QRCode.toBuffer(qrUrl, { margin: 2, width: 512 });
      res.setHeader("Content-Type", "image/png");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${safeSlug}-qr.png"`,
      );
      return res.send(pngBuffer);
    } catch (error) {
      console.error("[GET /forms/:id/qr/download]", error);
      return sendError(res, "Failed to download QR code");
    }
  },
);

// ==========================================
// 2. EXPIRY, DUPLICATE PREVENTION & OFFLINE SETTINGS
// ==========================================
const accessSettingsSchema = z.object({
  expirySettings: z
    .object({
      mode: z.enum(["never", "date", "duration"]).default("never"),
      expiresAt: z.string().nullable().optional(),
      durationValue: z.number().min(1).max(8760).optional(),
      durationUnit: z.enum(["hours", "days"]).optional(),
      closedMessage: z.string().max(500).optional(),
    })
    .optional(),
  duplicatePrevention: z
    .object({
      mode: z.enum(["none", "email", "mobile", "both"]).default("none"),
      message: z.string().max(500).optional(),
      requireVerification: z.boolean().optional(),
    })
    .optional(),
  offlineSettings: z
    .object({
      enabled: z.boolean().default(true),
      maxCachedDays: z.number().min(1).max(90).optional(),
    })
    .optional(),
});

router.get(
  "/forms/:id/access-settings",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);
      const form = access.form;
      return sendSuccess(res, {
        status: form.status,
        expiresAt: form.expiresAt || form.expirySettings?.expiresAt || null,
        expirySettings: form.expirySettings || { mode: "never" },
        duplicatePrevention: form.duplicatePrevention || {
          mode: "none",
          requireVerification: false,
        },
        offlineSettings: form.offlineSettings || {
          enabled: true,
          maxCachedDays: 7,
        },
      });
    } catch (error) {
      console.error("[GET /forms/:id/access-settings]", error);
      return sendError(res, "Failed to load access settings");
    }
  },
);

router.patch(
  "/forms/:id/access-settings",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const parsed = accessSettingsSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return sendError(
          res,
          parsed.error.issues[0]?.message || "Invalid access settings",
          400,
        );
      }

      const form = access.form;
      if (parsed.data.expirySettings) {
        const exp = parsed.data.expirySettings;
        let computedExpiry: Date | undefined;

        if (exp.mode === "date" && exp.expiresAt) {
          computedExpiry = new Date(exp.expiresAt);
        } else if (exp.mode === "duration" && exp.durationValue) {
          const ms =
            exp.durationUnit === "hours"
              ? exp.durationValue * 3600 * 1000
              : exp.durationValue * 24 * 3600 * 1000;
          computedExpiry = new Date(Date.now() + ms);
        }

        form.expirySettings = {
          mode: exp.mode,
          expiresAt: computedExpiry,
          durationValue: exp.durationValue,
          durationUnit: exp.durationUnit || "days",
          closedMessage: exp.closedMessage,
          manuallyReopenedAt: form.expirySettings?.manuallyReopenedAt,
        };
        form.expiresAt = computedExpiry;
        form.markModified("expirySettings");
      }

      if (parsed.data.duplicatePrevention) {
        form.duplicatePrevention = {
          mode: parsed.data.duplicatePrevention.mode,
          message: parsed.data.duplicatePrevention.message,
          requireVerification: Boolean(
            parsed.data.duplicatePrevention.requireVerification,
          ),
        };
        form.markModified("duplicatePrevention");
      }

      if (parsed.data.offlineSettings) {
        form.offlineSettings = {
          enabled: parsed.data.offlineSettings.enabled,
          maxCachedDays: parsed.data.offlineSettings.maxCachedDays || 7,
        };
        form.markModified("offlineSettings");
      }

      await form.save();
      return sendSuccess(res, {
        status: form.status,
        expiresAt: form.expiresAt || null,
        expirySettings: form.expirySettings,
        duplicatePrevention: form.duplicatePrevention,
        offlineSettings: form.offlineSettings,
      });
    } catch (error) {
      console.error("[PATCH /forms/:id/access-settings]", error);
      return sendError(res, "Failed to update access settings");
    }
  },
);

router.post(
  "/forms/:id/reopen",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const form = access.form;
      const extendHours = Number(req.body?.extendHours || 0);
      let nextExpiresAt: Date | undefined = undefined;

      if (extendHours > 0) {
        nextExpiresAt = new Date(Date.now() + extendHours * 3600 * 1000);
      } else if (req.body?.expiresAt) {
        nextExpiresAt = new Date(req.body.expiresAt);
      }

      form.status = "ACTIVE";
      form.isPaused = false;
      form.expiresAt = nextExpiresAt;
      form.expirySettings = {
        mode: nextExpiresAt ? "date" : "never",
        expiresAt: nextExpiresAt,
        closedMessage: form.expirySettings?.closedMessage,
        manuallyReopenedAt: new Date(),
      };
      form.markModified("expirySettings");
      await form.save();

      dispatchFormLifecycleWebhook(form, "form.published", {
        reopenedAt: new Date().toISOString(),
      });

      return sendSuccess(res, {
        status: form.status,
        expiresAt: form.expiresAt || null,
        expirySettings: form.expirySettings,
      });
    } catch (error) {
      console.error("[POST /forms/:id/reopen]", error);
      return sendError(res, "Failed to reopen form");
    }
  },
);

// ==========================================
// 3. PRINT HISTORY DASHBOARD & CSV EXPORT
// ==========================================
async function buildPrintHistoryFilter(req: AuthRequest) {
  const query: Record<string, any> = {};
  const isPrivileged =
    req.user!.role === "ADMIN" || req.user!.role === "SUPER_ADMIN";

  if (!isPrivileged) {
    const ownedForms = await Form.find({
      createdBy: req.user!.id,
      deletedAt: null,
    })
      .select("_id")
      .lean();
    const ownedIds = ownedForms.map((f) => String(f._id));
    query.$or = [{ userId: req.user!.id }, { formId: { $in: ownedIds } }];
  }

  if (req.query.formId) query.formId = String(req.query.formId);
  if (req.query.action) query.action = String(req.query.action);
  if (req.query.mode) query.mode = String(req.query.mode);

  if (req.query.startDate || req.query.endDate) {
    query.createdAt = {};
    if (req.query.startDate) {
      query.createdAt.$gte = new Date(String(req.query.startDate));
    }
    if (req.query.endDate) {
      const end = new Date(String(req.query.endDate));
      end.setHours(23, 59, 59, 999);
      query.createdAt.$lte = end;
    }
  }

  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search).trim()), "i");
    query.$and = query.$and || [];
    query.$and.push({
      $or: [{ formTitle: rx }, { userName: rx }, { paperSize: rx }, { layoutType: rx }],
    });
  }

  return query;
}

router.get(
  "/print-history",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const query = await buildPrintHistoryFilter(req);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

      const [items, total] = await Promise.all([
        PrintHistory.find(query)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        PrintHistory.countDocuments(query),
      ]);

      // Enrich missing formTitle/userName for older records
      const formIds = Array.from(new Set(items.map((i) => i.formId)));
      const userIds = Array.from(new Set(items.map((i) => i.userId)));
      const [forms, users] = await Promise.all([
        Form.find({ _id: { $in: formIds } }).select("_id title").lean(),
        User.find({ _id: { $in: userIds } }).select("_id name email").lean(),
      ]);
      const formMap = new Map(forms.map((f) => [String(f._id), f.title]));
      const userMap = new Map(
        users.map((u) => [String(u._id), u.name || u.email]),
      );

      const enriched = items.map((item: any) => ({
        ...item,
        id: String(item._id),
        formTitle: item.formTitle || formMap.get(item.formId) || "Untitled Form",
        userName: item.userName || userMap.get(item.userId) || "User",
      }));

      return sendSuccess(res, {
        items: enriched,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      });
    } catch (error) {
      console.error("[GET /print-history]", error);
      return sendError(res, "Failed to load print history");
    }
  },
);

router.get(
  "/print-history/export",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const query = await buildPrintHistoryFilter(req);
      const items = await PrintHistory.find(query)
        .sort({ createdAt: -1 })
        .limit(2000)
        .lean();

      const rows = items.map((item: any) => ({
        id: String(item._id),
        formId: item.formId,
        formTitle: sanitizeSpreadsheetCell(item.formTitle || ""),
        userName: sanitizeSpreadsheetCell(item.userName || item.userId),
        action: sanitizeSpreadsheetCell(item.action),
        mode: sanitizeSpreadsheetCell(item.mode),
        paperSize: sanitizeSpreadsheetCell(item.paperSize),
        layoutType: sanitizeSpreadsheetCell(item.layoutType || "Standard"),
        copies: item.copies || 1,
        pageCount: item.pageCount || 1,
        createdAt: new Date(item.createdAt).toISOString(),
      }));

      const parser = new Parser({
        fields: [
          "id",
          "formId",
          "formTitle",
          "userName",
          "action",
          "mode",
          "paperSize",
          "layoutType",
          "copies",
          "pageCount",
          "createdAt",
        ],
      });
      const csv = rows.length > 0 ? parser.parse(rows) : "id,formId,formTitle,userName,action,mode,paperSize,layoutType,copies,pageCount,createdAt\n";

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="print-history.csv"',
      );
      return res.send(csv);
    } catch (error) {
      console.error("[GET /print-history/export]", error);
      return sendError(res, "Failed to export print history CSV");
    }
  },
);

router.get(
  "/print-history/:historyId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const item = await PrintHistory.findById(req.params.historyId).lean();
      if (!item) return sendError(res, "Print history record not found", 404);

      const isPrivileged =
        req.user!.role === "ADMIN" || req.user!.role === "SUPER_ADMIN";
      if (!isPrivileged && item.userId !== req.user!.id) {
        const access = await verifyFormAccess(req, item.formId);
        if ("error" in access) return sendError(res, access.error, access.status);
      }

      return sendSuccess(res, { ...item, id: String(item._id) });
    } catch (error) {
      console.error("[GET /print-history/:historyId]", error);
      return sendError(res, "Failed to load print history record");
    }
  },
);

router.post(
  "/forms/:id/print-history",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const user = await User.findById(req.user!.id).select("name email").lean();
      const record = await PrintHistory.create({
        formId: String(access.form._id),
        formTitle: access.form.title,
        workspaceId: access.form.workspaceId || "default",
        userId: req.user!.id,
        userName: user?.name || user?.email || "User",
        submissionId: req.body?.submissionId,
        action: req.body?.action || "direct_print",
        mode: req.body?.mode === "filled" ? "filled" : "blank",
        paperSize: String(req.body?.paperSize || "A4"),
        layoutType: String(req.body?.layoutType || "Standard"),
        copies: Math.max(1, Number(req.body?.copies) || 1),
        pageCount: Math.max(1, Number(req.body?.pageCount) || 1),
      });

      return sendSuccess(res, record, "Print history recorded", 201);
    } catch (error) {
      console.error("[POST /forms/:id/print-history]", error);
      return sendError(res, "Failed to record print history");
    }
  },
);

// ==========================================
// 4. SCHEDULED FORMS MANAGEMENT
// ==========================================
const scheduleInputSchema = z.object({
  openAt: z.string().nullable().optional(),
  closeAt: z.string().nullable().optional(),
  timezone: z.string().default("UTC"),
});

router.get(
  "/schedules",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const isPrivileged =
        req.user!.role === "ADMIN" || req.user!.role === "SUPER_ADMIN";
      const filter: Record<string, any> = isPrivileged
        ? {}
        : { createdBy: req.user!.id };
      if (req.query.formId) filter.formId = String(req.query.formId);
      if (req.query.status) filter.status = String(req.query.status);

      const schedules = await FormSchedule.find(filter)
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();

      const formIds = Array.from(new Set(schedules.map((s) => s.formId)));
      const forms = await Form.find({ _id: { $in: formIds } })
        .select("_id title slug status")
        .lean();
      const formMap = new Map(forms.map((f) => [String(f._id), f]));

      return sendSuccess(
        res,
        schedules.map((s: any) => ({
          ...s,
          id: String(s._id),
          form: formMap.get(s.formId) || null,
        })),
      );
    } catch (error) {
      console.error("[GET /schedules]", error);
      return sendError(res, "Failed to load schedules");
    }
  },
);

router.get(
  "/forms/:id/schedules",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const schedules = await FormSchedule.find({
        formId: String(access.form._id),
      })
        .sort({ createdAt: -1 })
        .lean();

      return sendSuccess(
        res,
        schedules.map((s: any) => ({ ...s, id: String(s._id) })),
      );
    } catch (error) {
      console.error("[GET /forms/:id/schedules]", error);
      return sendError(res, "Failed to load form schedules");
    }
  },
);

router.post(
  "/forms/:id/schedules",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const parsed = scheduleInputSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return sendError(
          res,
          parsed.error.issues[0]?.message || "Invalid schedule",
          400,
        );
      }

      const openAt = parsed.data.openAt
        ? new Date(parsed.data.openAt)
        : undefined;
      const closeAt = parsed.data.closeAt
        ? new Date(parsed.data.closeAt)
        : undefined;

      if (!openAt && !closeAt) {
        return sendError(res, "Provide at least an open or close date/time", 400);
      }
      if (openAt && closeAt && closeAt.getTime() <= openAt.getTime()) {
        return sendError(res, "Close time must be after open time", 400);
      }

      const now = Date.now();
      const initialStatus =
        openAt && openAt.getTime() > now ? "upcoming" : "active";

      const schedule = await FormSchedule.create({
        formId: String(access.form._id),
        workspaceId: access.form.workspaceId || "default",
        createdBy: req.user!.id,
        openAt,
        closeAt,
        timezone: parsed.data.timezone || "UTC",
        status: initialStatus,
      });

      // Sync form scheduledAt / expiresAt
      if (openAt && openAt.getTime() > now) {
        access.form.scheduledAt = openAt;
        if (access.form.status === "ACTIVE") {
          access.form.status = "PUBLISHED";
        }
      }
      if (closeAt) {
        access.form.expiresAt = closeAt;
      }
      await access.form.save();

      // Run worker immediately if openAt/closeAt is already due
      await processDueSchedules();

      const fresh = await FormSchedule.findById(schedule._id).lean();
      return sendSuccess(res, { ...fresh, id: String(schedule._id) }, "Schedule saved", 201);
    } catch (error) {
      console.error("[POST /forms/:id/schedules]", error);
      return sendError(res, "Failed to create schedule");
    }
  },
);

router.patch(
  "/schedules/:scheduleId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const schedule = await FormSchedule.findById(req.params.scheduleId);
      if (!schedule) return sendError(res, "Schedule not found", 404);

      const access = await verifyFormAccess(req, schedule.formId);
      if ("error" in access) return sendError(res, access.error, access.status);

      if (req.body?.openAt !== undefined) {
        schedule.openAt = req.body.openAt ? new Date(req.body.openAt) : undefined;
        schedule.openExecutedAt = undefined;
      }
      if (req.body?.closeAt !== undefined) {
        schedule.closeAt = req.body.closeAt ? new Date(req.body.closeAt) : undefined;
        schedule.closeExecutedAt = undefined;
      }
      if (req.body?.timezone) schedule.timezone = String(req.body.timezone);
      if (req.body?.status === "cancelled") schedule.status = "cancelled";

      await schedule.save();
      await processDueSchedules();

      return sendSuccess(res, schedule, "Schedule updated");
    } catch (error) {
      console.error("[PATCH /schedules/:scheduleId]", error);
      return sendError(res, "Failed to update schedule");
    }
  },
);

router.delete(
  "/schedules/:scheduleId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const schedule = await FormSchedule.findById(req.params.scheduleId);
      if (!schedule) return sendError(res, "Schedule not found", 404);

      const access = await verifyFormAccess(req, schedule.formId);
      if ("error" in access) return sendError(res, access.error, access.status);

      schedule.status = "cancelled";
      await schedule.save();
      return sendSuccess(res, { id: String(schedule._id) }, "Schedule cancelled");
    } catch (error) {
      console.error("[DELETE /schedules/:scheduleId]", error);
      return sendError(res, "Failed to cancel schedule");
    }
  },
);

export default router;
