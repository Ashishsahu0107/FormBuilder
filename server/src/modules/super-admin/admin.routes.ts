import { Router, Response } from "express";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { requirePermission } from "@/middleware/rbac.middleware";
import { User } from "@/models/User.model";
import { Workspace } from "@/models/Workspace.model";
import { Form } from "@/models/Form.model";
import { Submission } from "@/models/Submission.model";
import { Subscription } from "@/models/Subscription.model";
import { Payment } from "@/models/Payment.model";
import { SupportTicket } from "@/models/SupportTicket.model";
import { sendSuccess, sendError } from "@/utils/response";
import adminUsersRoutes from "./admin.users.routes";
import adminBillingRoutes from "./admin.billing.routes";
import adminSystemRoutes from "./admin.system.routes";

const router = Router();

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


router.use(adminUsersRoutes);
router.use(adminBillingRoutes);
router.use(adminSystemRoutes);

export default router;
