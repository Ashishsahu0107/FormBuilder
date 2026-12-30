import { Router, Response } from "express";
import { z } from "zod";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { Form } from "@/models/Form.model";
import { Submission } from "@/models/Submission.model";
import { AuditLog } from "@/models/AuditLog.model";
import { Notification } from "@/models/Notification.model";
import { User } from "@/models/User.model";
import { sendSuccess, sendError, sendPaginated } from "@/utils/response";

const router = Router();

function getFormScopeQuery(user: { id: string; role: string }) {
  const query: Record<string, unknown> = { deletedAt: null };
  if (user.role === "APPROVER") {
    query.$or = [
      { createdBy: user.id },
      { status: { $in: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED"] } },
    ];
  } else if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
    query.createdBy = user.id;
  }
  return query;
}

// GET /api/dashboard/overview
router.get(
  "/overview",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const scope = getFormScopeQuery(req.user!);

      const [agg] = await Form.aggregate([
        { $match: scope },
        {
          $group: {
            _id: null,
            totalForms: { $sum: 1 },
            publishedForms: {
              $sum: {
                $cond: [{ $in: ["$status", ["PUBLISHED", "ACTIVE"]] }, 1, 0],
              },
            },
            draftForms: {
              $sum: { $cond: [{ $eq: ["$status", "DRAFT"] }, 1, 0] },
            },
            submittedForms: {
              $sum: { $cond: [{ $eq: ["$status", "SUBMITTED"] }, 1, 0] },
            },
            archivedForms: {
              $sum: { $cond: [{ $eq: ["$status", "ARCHIVED"] }, 1, 0] },
            },
            underReviewForms: {
              $sum: { $cond: [{ $eq: ["$status", "UNDER_REVIEW"] }, 1, 0] },
            },
            approvedForms: {
              $sum: { $cond: [{ $eq: ["$status", "APPROVED"] }, 1, 0] },
            },
            rejectedForms: {
              $sum: { $cond: [{ $eq: ["$status", "REJECTED"] }, 1, 0] },
            },
            totalViews: { $sum: { $ifNull: ["$views", 0] } },
            formIds: { $push: "$_id" },
          },
        },
      ]);

      const totalForms = agg?.totalForms || 0;
      const publishedForms = agg?.publishedForms || 0;
      const draftForms = agg?.draftForms || 0;
      const submittedForms = agg?.submittedForms || 0;
      const archivedForms = agg?.archivedForms || 0;
      const underReviewForms = agg?.underReviewForms || 0;
      const approvedForms = agg?.approvedForms || 0;
      const rejectedForms = agg?.rejectedForms || 0;
      const totalViews = agg?.totalViews || 0;
      const formIds: string[] = (agg?.formIds || []).map(String);

      const totalSubmissions =
        formIds.length > 0
          ? await Submission.countDocuments({ formId: { $in: formIds } })
          : 0;

      return sendSuccess(res, {
        totalForms,
        publishedForms,
        draftForms,
        submittedForms,
        archivedForms,
        underReviewForms,
        approvedForms,
        rejectedForms,
        totalSubmissions,
        totalViews,
      });
    } catch (error) {
      console.error("[GET /dashboard/overview]", error);
      return sendError(res, "Failed to load dashboard overview");
    }
  },
);

// GET /api/dashboard/analytics?period=daily|weekly|monthly
const analyticsQuerySchema = z.object({
  period: z.enum(["daily", "weekly", "monthly"]).default("daily"),
});

router.get(
  "/analytics",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const parsed = analyticsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return sendError(res, "Invalid analytics period", 400);
      }
      const { period } = parsed.data;
      const scope = getFormScopeQuery(req.user!);

      const accessibleForms = await Form.find(scope)
        .select("_id title slug views status")
        .lean();
      const formIds = accessibleForms.map((f) => String(f._id));

      if (formIds.length === 0) {
        return sendSuccess(res, {
          period,
          series: [],
          topForms: [],
        });
      }

      const now = new Date();
      const startDate = new Date(now);
      let dateFormat = "%Y-%m-%d";

      if (period === "daily") {
        startDate.setDate(now.getDate() - 14);
        dateFormat = "%Y-%m-%d";
      } else if (period === "weekly") {
        startDate.setDate(now.getDate() - 84); // 12 weeks
        dateFormat = "%Y-W%V";
      } else {
        startDate.setMonth(now.getMonth() - 11);
        startDate.setDate(1);
        dateFormat = "%Y-%m";
      }

      const [seriesAgg, topFormsAgg] = await Promise.all([
        Submission.aggregate([
          {
            $match: {
              formId: { $in: formIds },
              createdAt: { $gte: startDate },
            },
          },
          {
            $group: {
              _id: {
                $dateToString: { format: dateFormat, date: "$createdAt" },
              },
              submissions: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              label: "$_id",
              submissions: 1,
            },
          },
        ]),
        Submission.aggregate([
          { $match: { formId: { $in: formIds } } },
          { $group: { _id: "$formId", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 5 },
        ]),
      ]);

      const formMap = new Map(accessibleForms.map((f) => [String(f._id), f]));
      const topForms = topFormsAgg.map((item) => {
        const form = formMap.get(item._id);
        return {
          id: item._id,
          title: form?.title || "Untitled Form",
          slug: form?.slug || "",
          status: form?.status || "DRAFT",
          views: form?.views || 0,
          submissions: item.count,
        };
      });

      return sendSuccess(res, {
        period,
        series: seriesAgg,
        topForms,
      });
    } catch (error) {
      console.error("[GET /dashboard/analytics]", error);
      return sendError(res, "Failed to load analytics");
    }
  },
);

// GET /api/dashboard/recent-forms
router.get(
  "/recent-forms",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 5, 20);
      const scope = getFormScopeQuery(req.user!);

      const forms = await Form.find(scope)
        .sort({ updatedAt: -1 })
        .limit(limit)
        .populate("createdBy", "name email")
        .lean();

      const formIds = forms.map((f) => String(f._id));
      const counts =
        formIds.length > 0
          ? await Submission.aggregate([
              { $match: { formId: { $in: formIds } } },
              { $group: { _id: "$formId", count: { $sum: 1 } } },
            ])
          : [];
      const countMap = new Map(counts.map((c) => [c._id, c.count]));

      const enriched = forms.map((f) => ({
        ...f,
        id: String(f._id),
        submissionCount: countMap.get(String(f._id)) || 0,
      }));

      return sendSuccess(res, enriched);
    } catch (error) {
      console.error("[GET /dashboard/recent-forms]", error);
      return sendError(res, "Failed to load recent forms");
    }
  },
);

// GET /api/dashboard/activities
router.get(
  "/activities",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);
      const query: Record<string, unknown> = {};
      if (req.user!.role !== "ADMIN" && req.user!.role !== "SUPER_ADMIN") {
        query.userId = req.user!.id;
      }

      const logs = await AuditLog.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      const userIds = [
        ...new Set(logs.map((l) => l.userId).filter(Boolean) as string[]),
      ];
      const users =
        userIds.length > 0
          ? await User.find({ _id: { $in: userIds } })
              .select("name email")
              .lean()
          : [];
      const userMap = new Map(users.map((u) => [String(u._id), u]));

      const enriched = logs.map((l) => ({
        id: String(l._id),
        action: l.action,
        resource: l.resource,
        resourceId: l.resourceId,
        details: l.details,
        createdAt: l.createdAt,
        user: l.userId ? userMap.get(l.userId) || null : null,
      }));

      return sendSuccess(res, enriched);
    } catch (error) {
      console.error("[GET /dashboard/activities]", error);
      return sendError(res, "Failed to load recent activities");
    }
  },
);

// GET /api/dashboard/notifications
router.get(
  "/notifications",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const notifications = await Notification.find({ userId: req.user!.id })
        .sort({ createdAt: -1 })
        .limit(20);
      const unreadCount = await Notification.countDocuments({
        userId: req.user!.id,
        read: false,
      });

      return sendSuccess(res, { notifications, unreadCount });
    } catch (error) {
      console.error("[GET /dashboard/notifications]", error);
      return sendError(res, "Failed to load notifications");
    }
  },
);

// PATCH /api/dashboard/notifications/read-all
router.patch(
  "/notifications/read-all",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      await Notification.updateMany(
        { userId: req.user!.id, read: false },
        { $set: { read: true } },
      );
      return sendSuccess(res, null, "All notifications marked as read");
    } catch (error) {
      console.error("[PATCH /dashboard/notifications/read-all]", error);
      return sendError(res, "Failed to update notifications");
    }
  },
);

// PATCH /api/dashboard/notifications/:id/read
router.patch(
  "/notifications/:id/read",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const notif = await Notification.findOneAndUpdate(
        { _id: req.params.id, userId: req.user!.id },
        { $set: { read: true } },
        { new: true },
      );
      if (!notif) return sendError(res, "Notification not found", 404);
      return sendSuccess(res, notif);
    } catch (error) {
      console.error("[PATCH /dashboard/notifications/:id/read]", error);
      return sendError(res, "Failed to mark notification as read");
    }
  },
);

// GET /api/dashboard/responses
router.get(
  "/responses",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);
      const search = (req.query.search as string) || "";
      const status = (req.query.status as string) || "";

      const scope = getFormScopeQuery(req.user!);
      const accessibleForms = await Form.find(scope)
        .select("_id title slug")
        .lean();
      const formIds = accessibleForms.map((f) => String(f._id));
      const formMap = new Map(accessibleForms.map((f) => [String(f._id), f]));

      if (formIds.length === 0) {
        return sendPaginated(res, [], 0, page, limit);
      }

      const subQuery: Record<string, unknown> = { formId: { $in: formIds } };
      if (status && status !== "ALL") subQuery.status = status;
      if (search) {
        subQuery.$or = [
          { referenceNumber: { $regex: search, $options: "i" } },
          { formSlug: { $regex: search, $options: "i" } },
        ];
      }

      const [submissions, total] = await Promise.all([
        Submission.find(subQuery)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Submission.countDocuments(subQuery),
      ]);

      const enriched = submissions.map((s) => {
        const form = formMap.get(s.formId);
        return {
          ...s,
          id: String(s._id),
          formTitle: form?.title || s.formSlug,
        };
      });

      return sendPaginated(res, enriched, total, page, limit);
    } catch (error) {
      console.error("[GET /dashboard/responses]", error);
      return sendError(res, "Failed to load responses");
    }
  },
);

// GET /api/dashboard/team
router.get("/team", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const query =
      req.user!.role === "ADMIN" || req.user!.role === "SUPER_ADMIN"
        ? {}
        : { _id: req.user!.id };

    const users = await User.find(query)
      .select("name email role isActive createdAt")
      .sort({ createdAt: -1 })
      .lean();

    const formatted = users.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt,
    }));

    return sendSuccess(res, formatted);
  } catch (error) {
    console.error("[GET /dashboard/team]", error);
    return sendError(res, "Failed to load team members");
  }
});

export default router;
