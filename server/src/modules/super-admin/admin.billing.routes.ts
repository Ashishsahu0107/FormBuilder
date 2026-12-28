import { Router, Response } from "express";
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { requirePermission } from "@/middleware/rbac.middleware";
import { User } from "@/models/User.model";
import { Plan } from "@/models/Plan.model";
import { Subscription } from "@/models/Subscription.model";
import { Payment } from "@/models/Payment.model";
import { sendSuccess, sendError, sendPaginated } from "@/utils/response";
import { logAdminAction } from "./admin.helpers";

const router = Router();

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


export default router;
