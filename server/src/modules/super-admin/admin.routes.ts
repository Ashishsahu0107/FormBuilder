import { Router, Response } from "express";
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { requirePermission } from "@/middleware/rbac.middleware";
import { User } from "@/models/User.model";
import { Workspace } from "@/models/Workspace.model";
import { Form } from "@/models/Form.model";
import { Submission } from "@/models/Submission.model";
import { Plan } from "@/models/Plan.model";
import { Subscription } from "@/models/Subscription.model";
import { Payment } from "@/models/Payment.model";
import { Template } from "@/models/Template.model";
import { SupportTicket } from "@/models/SupportTicket.model";
import { AuditLog } from "@/models/AuditLog.model";
import { Notification } from "@/models/Notification.model";
import { PlatformSettings } from "@/models/PlatformSettings.model";
import { encryptSecret, maskSecret } from "@/utils/crypto";
import { sendSuccess, sendError, sendPaginated } from "@/utils/response";
import { escapeRegex } from "@/utils/sanitize";

const router = Router();

async function logAdminAction(
  req: AuthRequest,
  action: string,
  resource: string,
  resourceId?: string,
  details?: Record<string, unknown>,
) {
  await AuditLog.create({
    userId: req.user!.id,
    action,
    resource,
    resourceId,
    details,
    ipAddress: req.ip,
  });
}

// 1. SUPER ADMIN OVERVIEW
router.get(
  "/overview",
  authenticate,
  requirePermission("admin:overview"),
  async (_req: AuthRequest, res: Response) => {
    try {
      const [
        totalUsers,
        activeUsers,
        totalWorkspaces,
        totalForms,
        publishedForms,
        totalSubmissions,
        activeSubscriptions,
        cancelledSubscriptions,
        revenueAgg,
        mrrAgg,
        userGrowth,
        revenueSeries,
        submissionsSeries,
      ] = await Promise.all([
        User.countDocuments({ deletedAt: null }),
        User.countDocuments({
          deletedAt: null,
          isActive: true,
          isSuspended: { $ne: true },
        }),
        Workspace.countDocuments(),
        Form.countDocuments({ deletedAt: null }),
        Form.countDocuments({
          deletedAt: null,
          status: { $in: ["PUBLISHED", "ACTIVE"] },
        }),
        Submission.countDocuments(),
        Subscription.countDocuments({ status: { $in: ["active", "trialing"] } }),
        Subscription.countDocuments({ status: "cancelled" }),
        Payment.aggregate([
          { $match: { status: "success" } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ]),
        Subscription.aggregate([
          { $match: { status: "active" } },
          {
            $group: {
              _id: null,
              mrr: {
                $sum: {
                  $cond: [
                    { $eq: ["$billingCycle", "yearly"] },
                    { $divide: ["$amount", 12] },
                    "$amount",
                  ],
                },
              },
            },
          },
        ]),
        User.aggregate([
          { $match: { deletedAt: null } },
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 12 },
          { $project: { _id: 0, label: "$_id", count: 1 } },
        ]),
        Payment.aggregate([
          { $match: { status: "success" } },
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
              revenue: { $sum: "$amount" },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 12 },
          { $project: { _id: 0, label: "$_id", revenue: 1 } },
        ]),
        Submission.aggregate([
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 14 },
          { $project: { _id: 0, label: "$_id", count: 1 } },
        ]),
      ]);

      return sendSuccess(res, {
        kpis: {
          totalUsers,
          activeUsers,
          totalWorkspaces,
          totalForms,
          publishedForms,
          totalSubmissions,
          activeSubscriptions,
          cancelledSubscriptions,
          totalRevenue: revenueAgg[0]?.total || 0,
          mrr: Math.round((mrrAgg[0]?.mrr || 0) * 100) / 100,
        },
        charts: {
          userGrowth,
          revenueSeries,
          submissionsSeries,
        },
      });
    } catch (error) {
      console.error("[GET /admin/overview]", error);
      return sendError(res, "Failed to load Super Admin overview");
    }
  },
);

// 2. USER MANAGEMENT
router.get(
  "/users",
  authenticate,
  requirePermission("users:read"),
  async (req: AuthRequest, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);
      const search = (req.query.search as string) || "";
      const role = (req.query.role as string) || "";
      const status = (req.query.status as string) || "";

      const query: Record<string, unknown> = { deletedAt: null };
      if (role && role !== "ALL") query.role = role;
      if (status === "suspended") query.isSuspended = true;
      if (status === "active") {
        query.isActive = true;
        query.isSuspended = { $ne: true };
      }
      if (status === "inactive") query.isActive = false;
      if (search) {
        const safeSearch = escapeRegex(search);
        query.$or = [
          { name: { $regex: safeSearch, $options: "i" } },
          { email: { $regex: safeSearch, $options: "i" } },
        ];
      }

      const [users, total] = await Promise.all([
        User.find(query)
          .select("-password")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        User.countDocuments(query),
      ]);

      return sendPaginated(res, users, total, page, limit);
    } catch {
      return sendError(res, "Failed to load users");
    }
  },
);

router.get(
  "/users/:id",
  authenticate,
  requirePermission("users:read"),
  async (req: AuthRequest, res: Response) => {
    try {
      const user = await User.findOne({
        _id: req.params.id,
        deletedAt: null,
      }).select("-password");
      if (!user) return sendError(res, "User not found", 404);

      const [forms, workspaces, subscriptions, payments] = await Promise.all([
        Form.find({ createdBy: user._id, deletedAt: null })
          .select("title slug status responseCount views createdAt")
          .lean(),
        Workspace.find({
          $or: [{ ownerId: user._id }, { memberIds: user._id }],
        }).lean(),
        Subscription.find({ userId: user._id }).populate("planId").lean(),
        Payment.find({ userId: user._id }).sort({ createdAt: -1 }).lean(),
      ]);

      const formIds = forms.map((f) => String(f._id));
      const submissionCount = formIds.length
        ? await Submission.countDocuments({ formId: { $in: formIds } })
        : 0;

      return sendSuccess(res, {
        user,
        stats: { formCount: forms.length, submissionCount },
        forms,
        workspaces,
        subscriptions,
        payments,
      });
    } catch {
      return sendError(res, "Failed to load user details");
    }
  },
);

router.patch(
  "/users/:id",
  authenticate,
  requirePermission("users:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const target = await User.findOne({
        _id: req.params.id,
        deletedAt: null,
      });
      if (!target) return sendError(res, "User not found", 404);

      const { isActive, isSuspended, role, planId } = req.body || {};

      // Prevent role elevation unless actor is SUPER_ADMIN
      if (role !== undefined && role !== target.role) {
        if (req.user!.role !== "SUPER_ADMIN") {
          return sendError(
            res,
            "Only Super Admin can change user roles",
            403,
          );
        }
        if (target._id === req.user!.id && role !== "SUPER_ADMIN") {
          return sendError(
            res,
            "Super Admin cannot demote themselves",
            400,
          );
        }
        target.role = role;
        await logAdminAction(req, "PERMISSION_CHANGED", "USER", target._id, {
          newRole: role,
        });
      }

      if (typeof isActive === "boolean") target.isActive = isActive;
      if (typeof isSuspended === "boolean") {
        if (target._id === req.user!.id && isSuspended) {
          return sendError(res, "Cannot suspend yourself", 400);
        }
        target.isSuspended = isSuspended;
        await logAdminAction(
          req,
          isSuspended ? "USER_SUSPENDED" : "USER_UNSUSPENDED",
          "USER",
          target._id,
        );
      }

      if (planId) {
        const plan = await Plan.findById(planId);
        if (!plan) return sendError(res, "Plan not found", 404);
        target.planId = plan._id;
        await Subscription.findOneAndUpdate(
          { userId: target._id, status: { $in: ["active", "trialing"] } },
          {
            $set: {
              planId: plan._id,
              amount: plan.monthlyPrice,
              status: "active",
            },
            $push: {
              history: {
                action: "PLAN_CHANGED_BY_ADMIN",
                toPlanId: plan._id,
                date: new Date(),
                by: req.user!.id,
              },
            },
          },
          { upsert: true, new: true },
        );
        await logAdminAction(req, "PLAN_CHANGED", "USER", target._id, {
          planId: plan._id,
          planName: plan.name,
        });
      }

      await target.save();
      return sendSuccess(res, target, "User updated");
    } catch {
      return sendError(res, "Failed to update user");
    }
  },
);

router.delete(
  "/users/:id",
  authenticate,
  requirePermission("users:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const target = await User.findById(req.params.id);
      if (!target) return sendError(res, "User not found", 404);
      if (target._id === req.user!.id) {
        return sendError(res, "Cannot delete your own account", 400);
      }

      target.deletedAt = new Date();
      target.isActive = false;
      await target.save();

      await logAdminAction(req, "USER_DELETED", "USER", target._id, {
        email: target.email,
      });
      return sendSuccess(res, null, "User deleted");
    } catch {
      return sendError(res, "Failed to delete user");
    }
  },
);

// 3. WORKSPACE MANAGEMENT
router.get(
  "/workspaces",
  authenticate,
  requirePermission("workspaces:read"),
  async (req: AuthRequest, res: Response) => {
    try {
      const search = (req.query.search as string) || "";
      const query: Record<string, unknown> = {};
      if (search) {
        const safeSearch = escapeRegex(search);
        query.$or = [
          { name: { $regex: safeSearch, $options: "i" } },
          { slug: { $regex: safeSearch, $options: "i" } },
        ];
      }

      const workspaces = await Workspace.find(query)
        .populate("ownerId", "name email")
        .populate("planId", "name")
        .sort({ createdAt: -1 })
        .lean();

      const enriched = await Promise.all(
        workspaces.map(async (ws: any) => {
          const [formCount, subCount] = await Promise.all([
            Form.countDocuments({
              workspaceId: String(ws._id),
              deletedAt: null,
            }),
            Submission.countDocuments({ workspaceId: String(ws._id) }),
          ]);
          return {
            ...ws,
            id: String(ws._id),
            formCount,
            submissionCount: subCount,
          };
        }),
      );

      return sendSuccess(res, enriched);
    } catch {
      return sendError(res, "Failed to load workspaces");
    }
  },
);

router.patch(
  "/workspaces/:id/status",
  authenticate,
  requirePermission("workspaces:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const status = req.body?.status === "suspended" ? "suspended" : "active";
      const ws = await Workspace.findByIdAndUpdate(
        req.params.id,
        { $set: { status } },
        { returnDocument: "after" },
      );
      if (!ws) return sendError(res, "Workspace not found", 404);

      await logAdminAction(
        req,
        status === "suspended" ? "WORKSPACE_SUSPENDED" : "WORKSPACE_RESTORED",
        "WORKSPACE",
        String(ws._id),
      );
      return sendSuccess(res, ws, `Workspace ${status}`);
    } catch {
      return sendError(res, "Failed to update workspace");
    }
  },
);

// 4. PLATFORM FORM MANAGEMENT
router.get(
  "/forms",
  authenticate,
  requirePermission("forms:read"),
  async (req: AuthRequest, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 15, 50);
      const search = (req.query.search as string) || "";
      const status = (req.query.status as string) || "";

      const query: Record<string, unknown> = { deletedAt: null };
      if (status === "REPORTED") query.isReported = true;
      else if (status === "SUSPENDED") query.isSuspended = true;
      else if (status && status !== "ALL") query.status = status;

      if (search) {
        const safeSearch = escapeRegex(search);
        query.$or = [
          { title: { $regex: safeSearch, $options: "i" } },
          { slug: { $regex: safeSearch, $options: "i" } },
        ];
      }

      const [forms, total] = await Promise.all([
        Form.find(query)
          .populate("createdBy", "name email")
          .sort({ updatedAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        Form.countDocuments(query),
      ]);

      return sendPaginated(res, forms, total, page, limit);
    } catch {
      return sendError(res, "Failed to load platform forms");
    }
  },
);

router.patch(
  "/forms/:id/status",
  authenticate,
  requirePermission("forms:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const { isSuspended, isReported } = req.body || {};
      const updates: Record<string, unknown> = {};
      if (typeof isSuspended === "boolean") updates.isSuspended = isSuspended;
      if (typeof isReported === "boolean") updates.isReported = isReported;

      const form = await Form.findOneAndUpdate(
        { _id: req.params.id, deletedAt: null },
        { $set: updates },
        { returnDocument: "after" },
      );
      if (!form) return sendError(res, "Form not found", 404);

      await logAdminAction(
        req,
        isSuspended ? "FORM_SUSPENDED" : "FORM_RESTORED",
        "FORM",
        form.id,
      );
      return sendSuccess(res, form, "Form status updated");
    } catch {
      return sendError(res, "Failed to update form");
    }
  },
);

// 5. PLANS & PRICING
const PLAN_ALLOWED_FIELDS = [
  "name",
  "code",
  "description",
  "monthlyPrice",
  "yearlyPrice",
  "formLimit",
  "submissionLimit",
  "storageLimitMB",
  "teamMemberLimit",
  "trialDays",
  "features",
  "isActive",
] as const;

function pickPlanPayload(body: Record<string, unknown>) {
  const payload: Record<string, unknown> = {};
  for (const key of PLAN_ALLOWED_FIELDS) {
    if (body[key] !== undefined) payload[key] = body[key];
  }
  return payload;
}

router.get(
  "/plans",
  authenticate,
  requirePermission("plans:read"),
  async (_req: AuthRequest, res: Response) => {
    try {
      const plans = await Plan.find().sort({ monthlyPrice: 1 });
      return sendSuccess(res, plans);
    } catch {
      return sendError(res, "Failed to load plans");
    }
  },
);

router.post(
  "/plans",
  authenticate,
  requirePermission("plans:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const plan = await Plan.create(pickPlanPayload(req.body || {}));
      await logAdminAction(req, "PLAN_CREATED", "PLAN", plan.id, {
        name: plan.name,
      });
      return sendSuccess(res, plan, "Plan created", 201);
    } catch (err: any) {
      return sendError(res, err.message || "Failed to create plan", 400);
    }
  },
);

router.patch(
  "/plans/:id",
  authenticate,
  requirePermission("plans:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const updates = pickPlanPayload(req.body || {});
      const plan = await Plan.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        { returnDocument: "after" },
      );
      if (!plan) return sendError(res, "Plan not found", 404);
      await logAdminAction(req, "PLAN_UPDATED", "PLAN", plan.id, {
        name: plan.name,
      });
      return sendSuccess(res, plan, "Plan updated");
    } catch {
      return sendError(res, "Failed to update plan");
    }
  },
);

// 6. SUBSCRIPTIONS
router.get(
  "/subscriptions",
  authenticate,
  requirePermission("subscriptions:read"),
  async (_req: AuthRequest, res: Response) => {
    try {
      const subs = await Subscription.find()
        .populate("userId", "name email")
        .populate("planId", "name monthlyPrice yearlyPrice")
        .sort({ createdAt: -1 });
      return sendSuccess(res, subs);
    } catch {
      return sendError(res, "Failed to load subscriptions");
    }
  },
);

router.post(
  "/subscriptions",
  authenticate,
  requirePermission("subscriptions:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const { userId, planId, billingCycle = "monthly", status = "active" } =
        req.body;
      const plan = await Plan.findById(planId);
      if (!plan) return sendError(res, "Plan not found", 404);

      const amount =
        billingCycle === "yearly" ? plan.yearlyPrice : plan.monthlyPrice;
      const startDate = new Date();
      const endDate = new Date(startDate);
      if (billingCycle === "yearly") endDate.setFullYear(endDate.getFullYear() + 1);
      else endDate.setMonth(endDate.getMonth() + 1);

      const sub = await Subscription.create({
        userId,
        planId,
        billingCycle,
        status,
        amount,
        startDate,
        endDate,
        history: [
          {
            action: "CREATED",
            toPlanId: planId,
            date: new Date(),
            by: req.user!.id,
          },
        ],
      });

      await User.updateOne({ _id: userId }, { $set: { planId } });
      await logAdminAction(req, "SUBSCRIPTION_CREATED", "SUBSCRIPTION", sub.id);
      return sendSuccess(res, sub, "Subscription created", 201);
    } catch {
      return sendError(res, "Failed to create subscription");
    }
  },
);

router.patch(
  "/subscriptions/:id",
  authenticate,
  requirePermission("subscriptions:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const sub = await Subscription.findById(req.params.id);
      if (!sub) return sendError(res, "Subscription not found", 404);

      const { status, planId, billingCycle } = req.body || {};
      const oldPlanId = sub.planId;

      if (planId && planId !== sub.planId) {
        const plan = await Plan.findById(planId);
        if (!plan) return sendError(res, "Plan not found", 404);
        sub.planId = plan._id;
        sub.amount =
          (billingCycle || sub.billingCycle) === "yearly"
            ? plan.yearlyPrice
            : plan.monthlyPrice;
        await User.updateOne({ _id: sub.userId }, { $set: { planId: plan._id } });
      }
      if (billingCycle) sub.billingCycle = billingCycle;
      if (status) {
        sub.status = status;
        if (status === "cancelled") sub.cancelledAt = new Date();
      }
      sub.history.push({
        action: status ? `STATUS_${status.toUpperCase()}` : "UPDATED",
        fromPlanId: oldPlanId,
        toPlanId: sub.planId,
        date: new Date(),
        by: req.user!.id,
      });

      await sub.save();
      await logAdminAction(req, "SUBSCRIPTION_UPDATED", "SUBSCRIPTION", sub.id, {
        status: sub.status,
        planId: sub.planId,
      });
      return sendSuccess(res, sub, "Subscription updated");
    } catch {
      return sendError(res, "Failed to update subscription");
    }
  },
);

// 7. PAYMENTS & REFUNDS
router.get(
  "/payments",
  authenticate,
  requirePermission("payments:read"),
  async (req: AuthRequest, res: Response) => {
    try {
      const status = req.query.status as string;
      const query: Record<string, unknown> = {};
      if (status && status !== "ALL") query.status = status;

      const payments = await Payment.find(query)
        .populate("userId", "name email")
        .sort({ createdAt: -1 })
        .limit(100);
      return sendSuccess(res, payments);
    } catch {
      return sendError(res, "Failed to load payments");
    }
  },
);

router.post(
  "/payments/:id/refund",
  authenticate,
  requirePermission("payments:refund"),
  async (req: AuthRequest, res: Response) => {
    const session = await mongoose.startSession().catch(() => null);
    try {
      const payment = await Payment.findById(req.params.id);
      if (!payment) return sendError(res, "Payment not found", 404);
      if (payment.status === "refunded") {
        return sendError(res, "Payment is already refunded", 400);
      }
      if (payment.status !== "success") {
        return sendError(res, "Only successful payments can be refunded", 400);
      }

      const refundAmt =
        typeof req.body?.amount === "number" && req.body.amount > 0
          ? Math.min(req.body.amount, payment.amount)
          : payment.amount;

      payment.status = "refunded";
      payment.refundedAmount = refundAmt;
      payment.refundedAt = new Date();
      await payment.save();

      await logAdminAction(req, "PAYMENT_REFUNDED", "PAYMENT", payment.id, {
        amount: refundAmt,
        invoiceNumber: payment.invoiceNumber,
      });

      return sendSuccess(res, payment, "Payment refunded successfully");
    } catch {
      return sendError(res, "Failed to process refund");
    } finally {
      session?.endSession();
    }
  },
);

// 8. REVENUE ANALYTICS
router.get(
  "/revenue",
  authenticate,
  requirePermission("revenue:read"),
  async (_req: AuthRequest, res: Response) => {
    try {
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const yearStart = new Date(now.getFullYear(), 0, 1);

      const [
        totalAgg,
        monthlyAgg,
        annualAgg,
        refundAgg,
        failedCount,
        activePaidCount,
        mrrAgg,
        planWiseAgg,
      ] = await Promise.all([
        Payment.aggregate([
          { $match: { status: "success" } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ]),
        Payment.aggregate([
          { $match: { status: "success", createdAt: { $gte: monthStart } } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ]),
        Payment.aggregate([
          { $match: { status: "success", createdAt: { $gte: yearStart } } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ]),
        Payment.aggregate([
          { $match: { status: "refunded" } },
          { $group: { _id: null, total: { $sum: "$refundedAmount" } } },
        ]),
        Payment.countDocuments({ status: "failed" }),
        Subscription.countDocuments({ status: "active", amount: { $gt: 0 } }),
        Subscription.aggregate([
          { $match: { status: "active" } },
          {
            $group: {
              _id: null,
              mrr: {
                $sum: {
                  $cond: [
                    { $eq: ["$billingCycle", "yearly"] },
                    { $divide: ["$amount", 12] },
                    "$amount",
                  ],
                },
              },
            },
          },
        ]),
        Subscription.aggregate([
          { $match: { status: "active" } },
          { $group: { _id: "$planId", count: { $sum: 1 }, revenue: { $sum: "$amount" } } },
        ]),
      ]);

      const plans = await Plan.find().select("name").lean();
      const planMap = new Map(plans.map((p) => [String(p._id), p.name]));

      return sendSuccess(res, {
        totalRevenue: totalAgg[0]?.total || 0,
        monthlyRevenue: monthlyAgg[0]?.total || 0,
        annualRevenue: annualAgg[0]?.total || 0,
        mrr: Math.round((mrrAgg[0]?.mrr || 0) * 100) / 100,
        activePaidSubscriptions: activePaidCount,
        refundTotals: refundAgg[0]?.total || 0,
        failedPayments: failedCount,
        planWiseRevenue: planWiseAgg.map((p) => ({
          planId: p._id,
          planName: planMap.get(p._id) || p._id,
          subscribers: p.count,
          revenue: p.revenue,
        })),
      });
    } catch {
      return sendError(res, "Failed to load revenue analytics");
    }
  },
);

// 9. ADMIN TEMPLATE MANAGEMENT
router.get(
  "/templates",
  authenticate,
  requirePermission("templates:manage"),
  async (_req: AuthRequest, res: Response) => {
    try {
      const templates = await Template.find().sort({ createdAt: -1 });
      return sendSuccess(res, templates);
    } catch {
      return sendError(res, "Failed to load templates");
    }
  },
);

router.patch(
  "/templates/:id",
  authenticate,
  requirePermission("templates:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body || {};
      const updates: Record<string, unknown> = {};
      const allowed = [
        "title",
        "description",
        "category",
        "thumbnail",
        "isPublic",
        "isFeatured",
        "schema",
      ];
      for (const k of allowed) {
        if (body[k] !== undefined) updates[k] = body[k];
      }
      const tpl = await Template.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        { returnDocument: "after" },
      );
      if (!tpl) return sendError(res, "Template not found", 404);
      return sendSuccess(res, tpl, "Template updated");
    } catch {
      return sendError(res, "Failed to update template");
    }
  },
);

// 10. SUPPORT TICKETS & ANNOUNCEMENTS
router.get(
  "/tickets",
  authenticate,
  requirePermission("support:manage"),
  async (_req: AuthRequest, res: Response) => {
    try {
      const tickets = await SupportTicket.find()
        .populate("userId", "name email")
        .sort({ updatedAt: -1 });
      return sendSuccess(res, tickets);
    } catch {
      return sendError(res, "Failed to load support tickets");
    }
  },
);

router.patch(
  "/tickets/:id",
  authenticate,
  requirePermission("support:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const updates: Record<string, unknown> = {};
      if (req.body?.status) updates.status = req.body.status;
      if (req.body?.priority) updates.priority = req.body.priority;
      const ticket = await SupportTicket.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        { returnDocument: "after" },
      );
      if (!ticket) return sendError(res, "Ticket not found", 404);
      return sendSuccess(res, ticket, "Ticket updated");
    } catch {
      return sendError(res, "Failed to update ticket");
    }
  },
);

router.post(
  "/tickets/:id/respond",
  authenticate,
  requirePermission("support:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const text = String(req.body?.message || "").trim();
      if (!text) return sendError(res, "Message is required", 400);

      const ticket = await SupportTicket.findByIdAndUpdate(
        req.params.id,
        {
          $push: {
            responses: {
              id: uuidv4(),
              authorId: req.user!.id,
              authorName: req.user!.email,
              authorRole: req.user!.role,
              message: text,
              createdAt: new Date(),
            },
          },
          $set: { status: "in_progress" },
        },
        { returnDocument: "after" },
      );
      if (!ticket) return sendError(res, "Ticket not found", 404);

      await Notification.create({
        userId: ticket.userId,
        title: "Support Ticket Update",
        message: `Admin replied to "${ticket.subject}".`,
        type: "info",
        link: "/help",
      });

      return sendSuccess(res, ticket, "Response sent");
    } catch {
      return sendError(res, "Failed to send response");
    }
  },
);

router.post(
  "/announcements",
  authenticate,
  requirePermission("announcements:send"),
  async (req: AuthRequest, res: Response) => {
    try {
      const { title, message } = req.body || {};
      if (!title || !message) {
        return sendError(res, "Title and message are required", 400);
      }
      const users = await User.find({ deletedAt: null, isActive: true })
        .select("_id")
        .lean();
      if (users.length > 0) {
        await Notification.insertMany(
          users.map((u) => ({
            userId: String(u._id),
            title,
            message,
            type: "info",
          })),
        );
      }
      await logAdminAction(req, "ANNOUNCEMENT_SENT", "SYSTEM", undefined, {
        title,
        recipientCount: users.length,
      });
      return sendSuccess(res, { sent: users.length }, "Announcement sent");
    } catch {
      return sendError(res, "Failed to send announcement");
    }
  },
);

// 11. AUDIT LOGS (Append-Only)
router.get(
  "/audit-logs",
  authenticate,
  requirePermission("audit:read"),
  async (req: AuthRequest, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const action = req.query.action as string;

    const query: Record<string, unknown> = {};
    if (action && action !== "ALL") query.action = action;

    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(query),
    ]);

    return sendPaginated(res, logs, total, page, limit);
  },
);

// 12. PLATFORM SETTINGS (Encrypted Secrets)
router.get(
  "/settings",
  authenticate,
  requirePermission("settings:read"),
  async (_req: AuthRequest, res: Response) => {
    let settings = await PlatformSettings.findById("global").lean();
    if (!settings) {
      settings = (await PlatformSettings.create({ _id: "global" })).toObject();
    }
    return sendSuccess(res, {
      platformName: settings.platformName,
      logoUrl: settings.logoUrl,
      faviconUrl: settings.faviconUrl,
      allowRegistration: settings.allowRegistration,
      maintenanceMode: settings.maintenanceMode,
      smtpHost: settings.smtpHost,
      smtpPort: settings.smtpPort,
      smtpUser: settings.smtpUser,
      smtpPassMasked: maskSecret(settings.encryptedSmtpPass),
      maxUploadSizeMB: settings.maxUploadSizeMB,
      seoTitle: settings.seoTitle,
      seoDescription: settings.seoDescription,
      stripePublicKey: settings.stripePublicKey,
      stripeSecretMasked: maskSecret(settings.encryptedStripeSecret),
      razorpayKeyId: settings.razorpayKeyId,
      razorpaySecretMasked: maskSecret(settings.encryptedRazorpaySecret),
    });
  },
);

router.patch(
  "/settings",
  authenticate,
  requirePermission("settings:manage"),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body || {};
      const updates: Record<string, unknown> = {};
      const plainFields = [
        "platformName",
        "logoUrl",
        "faviconUrl",
        "allowRegistration",
        "maintenanceMode",
        "smtpHost",
        "smtpPort",
        "smtpUser",
        "maxUploadSizeMB",
        "seoTitle",
        "seoDescription",
        "stripePublicKey",
        "razorpayKeyId",
      ];
      for (const k of plainFields) {
        if (body[k] !== undefined) updates[k] = body[k];
      }

      if (body.smtpPass) updates.encryptedSmtpPass = encryptSecret(body.smtpPass);
      if (body.stripeSecret) {
        updates.encryptedStripeSecret = encryptSecret(body.stripeSecret);
      }
      if (body.stripeWebhookSecret) {
        updates.encryptedStripeWebhookSecret = encryptSecret(
          body.stripeWebhookSecret,
        );
      }
      if (body.razorpaySecret) {
        updates.encryptedRazorpaySecret = encryptSecret(body.razorpaySecret);
      }
      if (body.razorpayWebhookSecret) {
        updates.encryptedRazorpayWebhookSecret = encryptSecret(
          body.razorpayWebhookSecret,
        );
      }

      await PlatformSettings.findByIdAndUpdate(
        "global",
        { $set: updates },
        { upsert: true, new: true },
      );

      await logAdminAction(req, "PLATFORM_SETTINGS_UPDATED", "SETTINGS", "global");
      return sendSuccess(res, null, "Platform settings updated");
    } catch {
      return sendError(res, "Failed to update platform settings");
    }
  },
);

export default router;
