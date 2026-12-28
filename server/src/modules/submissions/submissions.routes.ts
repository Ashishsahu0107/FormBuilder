import { Router, Response } from "express";
import { Parser } from "json2csv";
import * as XLSX from "xlsx";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { PrintHistory } from "@/models/PrintHistory.model";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { Submission } from "@/models/Submission.model";
import { sendSuccess, sendError, sendPaginated } from "@/utils/response";
import { escapeRegex, sanitizeSpreadsheetCell } from "@/utils/sanitize";
import { recordAuditEvent } from "@/utils/audit-logger";
import {
  generateBulkSubmissionsPdfBuffer,
  mergePrintSettings,
} from "@/modules/print/print.service";
import itemRoutes from "./submissions.item.routes";

const router = Router({ mergeParams: true });

const verifyFormAccess = async (
  formId: string,
  userId: string,
  role: string,
) => {
  const form = await Form.findOne({ _id: formId, deletedAt: null });
  if (!form) return null;
  if (
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    form.createdBy.toString() === userId
  ) {
    return form;
  }
  return null;
};

function buildFilterQuery(formId: string, queryParams: any) {
  const query: Record<string, unknown> = { formId };
  const filter = (queryParams.filter as string) || "all";

  if (filter === "archived") {
    query.isArchived = true;
  } else {
    query.isArchived = { $ne: true };
    if (filter === "unread") query.isRead = false;
    if (filter === "read") query.isRead = true;
    if (filter === "starred") query.isStarred = true;
  }

  if (queryParams.status && queryParams.status !== "ALL") {
    query.status = queryParams.status;
  }

  if (queryParams.startDate || queryParams.endDate) {
    const dateRange: Record<string, Date> = {};
    if (queryParams.startDate) {
      dateRange.$gte = new Date(queryParams.startDate as string);
    }
    if (queryParams.endDate) {
      const end = new Date(queryParams.endDate as string);
      end.setHours(23, 59, 59, 999);
      dateRange.$lte = end;
    }
    query.createdAt = dateRange;
  }

  if (queryParams.search) {
    const s = escapeRegex(String(queryParams.search).trim());
    if (s) {
      query.$or = [
        { referenceNumber: { $regex: s, $options: "i" } },
        { "respondent.email": { $regex: s, $options: "i" } },
      ];
    }
  }

  return query;
}

// GET /api/forms/:id/submissions
router.get("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const formId = req.params.id as string;
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 10, 100);
    const skip = (page - 1) * limit;

    const form = await verifyFormAccess(formId, req.user!.id, req.user!.role);
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const query = buildFilterQuery(form.id, req.query);
    const sortBy = (req.query.sortBy as string) || "createdAt";
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;
    const allowedSort = ["createdAt", "referenceNumber", "status"];
    const sortField = allowedSort.includes(sortBy) ? sortBy : "createdAt";

    const [
      submissions,
      total,
      allCount,
      unreadCount,
      readCount,
      starredCount,
      archivedCount,
    ] = await Promise.all([
      Submission.find(query)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit),
      Submission.countDocuments(query),
      Submission.countDocuments({ formId: form.id, isArchived: { $ne: true } }),
      Submission.countDocuments({
        formId: form.id,
        isArchived: { $ne: true },
        isRead: false,
      }),
      Submission.countDocuments({
        formId: form.id,
        isArchived: { $ne: true },
        isRead: true,
      }),
      Submission.countDocuments({
        formId: form.id,
        isArchived: { $ne: true },
        isStarred: true,
      }),
      Submission.countDocuments({ formId: form.id, isArchived: true }),
    ]);

    return res.json({
      success: true,
      data: submissions,
      counts: {
        all: allCount,
        unread: unreadCount,
        read: readCount,
        starred: starredCount,
        archived: archivedCount,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Fetch submissions error:", error);
    return sendError(res, "Failed to fetch submissions");
  }
});

// GET /api/forms/:id/submissions/export?format=csv|xlsx|pdf|json
router.get("/export", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const formId = req.params.id as string;
    const format = ((req.query.format as string) || "csv").toLowerCase();
    const form = await verifyFormAccess(formId, req.user!.id, req.user!.role);
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const query = buildFilterQuery(form.id, req.query);
    if (req.query.ids) {
      const idList = String(req.query.ids)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (idList.length > 0) query._id = { $in: idList };
    }

    const submissions = await Submission.find(query)
      .sort({ createdAt: -1 })
      .lean();

    if (!submissions.length) {
      return sendError(res, "No submissions to export", 404);
    }

    recordAuditEvent({
      userId: req.user!.id,
      actorEmail: req.user!.email,
      tenantId: form.workspaceId || "default",
      module: "data_transfer",
      action: "SUBMISSIONS_EXPORTED",
      resource: "Submission",
      formId: form.id,
      description: `Exported ${submissions.length} submissions as ${String(format).toUpperCase()}`,
      details: { format, count: submissions.length },
      req,
    }).catch(() => {});

    // Map field IDs to human-readable labels from current version
    const version = form.currentVersionId
      ? await FormVersion.findById(form.currentVersionId).lean()
      : null;
    const fieldLabelMap = new Map<string, string>();
    for (const sec of version?.schema?.sections || []) {
      for (const f of sec.fields || []) {
        fieldLabelMap.set(f.id, f.label || f.name || f.id);
      }
    }

    const selectedCols = req.query.columns
      ? String(req.query.columns)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : null;

    const flattenedData = submissions.map((sub: any) => {
      const row: Record<string, unknown> = {
        Reference: sub.referenceNumber,
        SubmittedAt: new Date(sub.createdAt).toISOString(),
        Status: sub.status,
      };
      if (sub.data && typeof sub.data === "object") {
        Object.entries(sub.data).forEach(([key, value]) => {
          if (selectedCols && !selectedCols.includes(key)) return;
          const label = fieldLabelMap.get(key) || key;
          if (Array.isArray(value)) {
            row[label] = value
              .map((item) =>
                typeof item === "object" && item !== null
                  ? JSON.stringify(item)
                  : String(item ?? ""),
              )
              .join(" | ");
          } else if (typeof value === "object" && value !== null) {
            const vObj = value as Record<string, unknown>;
            row[label] = vObj.name
              ? String(vObj.name)
              : JSON.stringify(vObj);
          } else {
            row[label] = value;
          }
        });
      }
      return row;
    });

    if (format === "json") {
      res.header("Content-Type", "application/json");
      res.attachment(`submissions-${form.slug}.json`);
      return res.send(JSON.stringify(flattenedData, null, 2));
    }

    if (format === "xlsx") {
      const safeRows = flattenedData.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([k, v]) => [k, sanitizeSpreadsheetCell(v)]),
        ),
      );
      const ws = XLSX.utils.json_to_sheet(safeRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Responses");
      const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
      res.header(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.attachment(`submissions-${form.slug}.xlsx`);
      return res.send(buffer);
    }

    if (format === "pdf") {
      if (!version?.schema) {
        return sendError(res, "Form version schema not found", 404);
      }
      const printSettings = mergePrintSettings(form.printSettings);
      const items = submissions.slice(0, 100).map((sub: any) => ({
        formTitle: form.title,
        formDescription: form.description,
        schema: version.schema,
        mode: "filled" as const,
        answers: (sub.data as Record<string, unknown>) || {},
        submissionMeta: {
          id: String(sub._id),
          submittedAt: sub.submittedAt || sub.createdAt,
          respondentEmail: sub.respondent?.email,
          respondentName: sub.respondent?.name,
        },
      }));

      const { buffer, pageCount } = await generateBulkSubmissionsPdfBuffer({
        items,
        printSettings,
        documentTitle: `${form.title} — Submissions`,
      });

      await PrintHistory.create({
        formId: String(form._id),
        formTitle: form.title,
        workspaceId: form.workspaceId || "default",
        userId: req.user!.id,
        userName: req.user!.email,
        action: "pdf_export",
        mode: "filled",
        paperSize: printSettings.paperSize,
        layoutType: `${printSettings.printTheme || "Standard"} (Bulk x${items.length})`,
        copies: items.length,
        pageCount,
      });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="submissions-${form.slug}.pdf"`,
      );
      res.setHeader("Content-Length", buffer.length);
      return res.send(buffer);
    }

    // Default: CSV
    const safeCsvRows = flattenedData.map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [k, sanitizeSpreadsheetCell(v)]),
      ),
    );
    const json2csvParser = new Parser();
    const csv = json2csvParser.parse(safeCsvRows);
    res.header("Content-Type", "text/csv; charset=utf-8");
    res.attachment(`submissions-${form.slug}.csv`);
    return res.send(csv);
  } catch (error) {
    console.error("Export submissions error:", error);
    return sendError(res, "Failed to export submissions");
  }
});

// GET /api/forms/:id/submissions/analytics
router.get(
  "/analytics",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const formId = req.params.id as string;
      const form = await verifyFormAccess(formId, req.user!.id, req.user!.role);
      if (!form) return sendError(res, "Form not found or access denied", 404);

      const totalSubmissions = await Submission.countDocuments({
        formId: form.id,
      });

      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const dailySubmissions = await Submission.aggregate([
        { $match: { formId: form.id, createdAt: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]);

      return sendSuccess(res, {
        views: form.views || 0,
        totalSubmissions,
        conversionRate: form.views
          ? ((totalSubmissions / form.views) * 100).toFixed(2)
          : 0,
        dailySubmissions: dailySubmissions.map((d) => ({
          date: d._id,
          count: d.count,
        })),
      });
    } catch (error) {
      console.error("Analytics error:", error);
      return sendError(res, "Failed to fetch analytics");
    }
  },
);

// POST /api/forms/:id/submissions/bulk
router.post("/bulk", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const formId = req.params.id as string;
    const form = await verifyFormAccess(formId, req.user!.id, req.user!.role);
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const { action, ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return sendError(res, "No submission IDs provided", 400);
    }

    const filter = { _id: { $in: ids }, formId: form.id };
    if (action === "mark_read") {
      await Submission.updateMany(filter, { $set: { isRead: true } });
    } else if (action === "mark_unread") {
      await Submission.updateMany(filter, { $set: { isRead: false } });
    } else if (action === "star") {
      await Submission.updateMany(filter, { $set: { isStarred: true } });
    } else if (action === "unstar") {
      await Submission.updateMany(filter, { $set: { isStarred: false } });
    } else if (action === "archive") {
      await Submission.updateMany(filter, { $set: { isArchived: true } });
    } else if (action === "unarchive") {
      await Submission.updateMany(filter, { $set: { isArchived: false } });
    } else if (action === "delete") {
      const result = await Submission.deleteMany(filter);
      if (result.deletedCount > 0) {
        await Form.updateOne(
          { _id: form.id },
          { $inc: { responseCount: -result.deletedCount } },
        );
      }
    } else {
      return sendError(res, "Invalid bulk action", 400);
    }

    return sendSuccess(res, null, "Bulk action applied");
  } catch (error) {
    console.error("Bulk submission action error:", error);
    return sendError(res, "Failed to perform bulk action");
  }
});

router.use(itemRoutes);

export default router;
