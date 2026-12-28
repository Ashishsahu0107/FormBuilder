import { Router, Response } from "express";
import { z } from "zod";
import { Parser } from "json2csv";
import { Form } from "@/models/Form.model";
import { FormSchedule } from "@/models/FormSchedule.model";
import { PrintHistory } from "@/models/PrintHistory.model";
import { User } from "@/models/User.model";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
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
