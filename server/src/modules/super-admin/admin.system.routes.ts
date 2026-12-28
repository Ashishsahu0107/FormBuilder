import { Router, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { requirePermission } from "@/middleware/rbac.middleware";
import { Template } from "@/models/Template.model";
import { SupportTicket } from "@/models/SupportTicket.model";
import { AuditLog } from "@/models/AuditLog.model";
import { Notification } from "@/models/Notification.model";
import { User } from "@/models/User.model";
import { PlatformSettings } from "@/models/PlatformSettings.model";
import { encryptSecret, maskSecret } from "@/utils/crypto";
import { sendSuccess, sendError, sendPaginated } from "@/utils/response";
import { logAdminAction } from "./admin.helpers";

const router = Router();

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
