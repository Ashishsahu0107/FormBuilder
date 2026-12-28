import { Router, Response } from "express";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { requirePermission } from "@/middleware/rbac.middleware";
import { User } from "@/models/User.model";
import { Workspace } from "@/models/Workspace.model";
import { Form } from "@/models/Form.model";
import { Plan } from "@/models/Plan.model";
import { Subscription } from "@/models/Subscription.model";
import { Payment } from "@/models/Payment.model";
import { Submission } from "@/models/Submission.model";
import { Notification } from "@/models/Notification.model";
import { sendSuccess, sendError, sendPaginated } from "@/utils/response";
import { escapeRegex } from "@/utils/sanitize";
import { logAdminAction } from "./admin.helpers";

const router = Router();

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


export default router;
