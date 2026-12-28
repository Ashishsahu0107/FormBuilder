import { Router, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { Form } from "@/models/Form.model";
import { Webhook, WebhookLog } from "@/models/Webhook.model";
import { EmailAutomation, EmailLog } from "@/models/EmailAutomation.model";
import { Submission } from "@/models/Submission.model";
import { retryWebhookLog } from "@/utils/automation-dispatcher";
import { validateWebhookUrl } from "@/utils/ssrf-guard";
import { sendSuccess, sendError } from "@/utils/response";
import workflowAutomationRoutes from "./automations.workflow.routes";

const router = Router({ mergeParams: true });

async function verifyFormOwner(formId: string, userId: string, role: string) {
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
}

// --- WEBHOOKS ---
const webhookSchema = z.object({
  url: z.string().url("Valid URL is required"),
  events: z.array(z.string()).min(1).optional(),
  enabled: z.boolean().optional(),
});

router.get(
  "/webhooks",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);
    const webhooks = await Webhook.find({ formId: form.id }).sort({
      createdAt: -1,
    });
    return sendSuccess(res, webhooks);
  },
);

router.post(
  "/webhooks",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const parsed = webhookSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || "Invalid webhook",
        400,
      );
    }

    const ssrf = await validateWebhookUrl(parsed.data.url);
    if (!ssrf.valid) {
      return sendError(res, ssrf.reason || "Invalid webhook URL", 400);
    }

    const secret = `whsec_${crypto.randomBytes(20).toString("hex")}`;
    const webhook = await Webhook.create({
      formId: form.id,
      workspaceId: form.workspaceId || "default",
      url: parsed.data.url,
      events: parsed.data.events || ["form.submission.created"],
      secret,
      enabled: parsed.data.enabled ?? true,
      createdBy: req.user!.id,
    });
    const whJson = webhook.toJSON() as unknown as Record<string, unknown>;
    return sendSuccess(res, { ...whJson, secret }, "Webhook created", 201);
  },
);

router.patch(
  "/webhooks/:webhookId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const updates: Record<string, unknown> = {};
    if (typeof req.body.url === "string") {
      const ssrf = await validateWebhookUrl(req.body.url);
      if (!ssrf.valid) {
        return sendError(res, ssrf.reason || "Invalid webhook URL", 400);
      }
      updates.url = req.body.url;
    }
    if (Array.isArray(req.body.events)) updates.events = req.body.events;
    if (typeof req.body.enabled === "boolean") updates.enabled = req.body.enabled;

    const wh = await Webhook.findOneAndUpdate(
      { _id: req.params.webhookId as string, formId: form.id },
      { $set: updates },
      { returnDocument: "after" },
    );
    if (!wh) return sendError(res, "Webhook not found", 404);
    return sendSuccess(res, wh, "Webhook updated");
  },
);

router.post(
  "/webhooks/:webhookId/regenerate-secret",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const newSecret = `whsec_${crypto.randomBytes(20).toString("hex")}`;
    const wh = await Webhook.findOneAndUpdate(
      { _id: req.params.webhookId as string, formId: form.id },
      { $set: { secret: newSecret } },
      { returnDocument: "after" },
    );
    if (!wh) return sendError(res, "Webhook not found", 404);
    return sendSuccess(
      res,
      { ...(wh.toJSON() as unknown as Record<string, unknown>), secret: newSecret },
      "Webhook secret regenerated",
    );
  },
);

router.delete(
  "/webhooks/:webhookId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    await Webhook.deleteOne({
      _id: req.params.webhookId as string,
      formId: form.id,
    });
    return sendSuccess(res, null, "Webhook deleted");
  },
);

router.get(
  "/webhooks/logs",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 50);
    const logs = await WebhookLog.find({ formId: form.id })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    return sendSuccess(res, logs);
  },
);

router.post(
  "/webhooks/logs/:logId/retry",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const log = await WebhookLog.findOne({
      _id: req.params.logId as string,
      formId: form.id,
    });
    if (!log) return sendError(res, "Log not found", 404);
    const submission = log.submissionId
      ? await Submission.findById(log.submissionId)
      : null;

    await retryWebhookLog(log._id, form, submission);
    return sendSuccess(res, null, "Webhook retry triggered");
  },
);

// --- EMAIL AUTOMATIONS ---
const automationSchema = z.object({
  name: z.string().min(1).max(120),
  trigger: z.enum(["submission", "conditional"]).default("submission"),
  recipientType: z.enum(["owner", "respondent", "custom"]),
  recipientFieldId: z.string().optional(),
  customEmail: z.string().optional(),
  subject: z.string().min(1).max(200),
  bodyTemplate: z.string().min(1).max(5000),
  conditionFieldId: z.string().optional(),
  conditionOperator: z.string().optional(),
  conditionValue: z.string().optional(),
  delayMinutes: z.number().min(0).max(10080).optional(),
  enabled: z.boolean().optional(),
});

router.get(
  "/automations",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);
    const list = await EmailAutomation.find({ formId: form.id }).sort({
      createdAt: -1,
    });
    return sendSuccess(res, list);
  },
);

router.post(
  "/automations",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const parsed = automationSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || "Invalid automation",
        400,
      );
    }

    const auto = await EmailAutomation.create({
      ...parsed.data,
      formId: form.id,
      createdBy: req.user!.id,
    });
    return sendSuccess(res, auto, "Automation created", 201);
  },
);

router.patch(
  "/automations/:autoId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const updated = await EmailAutomation.findOneAndUpdate(
      { _id: req.params.autoId as string, formId: form.id },
      { $set: req.body },
      { new: true },
    );
    if (!updated) return sendError(res, "Automation not found", 404);
    return sendSuccess(res, updated, "Automation updated");
  },
);

router.delete(
  "/automations/:autoId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    await EmailAutomation.deleteOne({
      _id: req.params.autoId as string,
      formId: form.id,
    });
    return sendSuccess(res, null, "Automation deleted");
  },
);

router.get(
  "/automations/logs",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const logs = await EmailLog.find({ formId: form.id })
      .sort({ createdAt: -1 })
      .limit(30);
    return sendSuccess(res, logs);
  },
);

// --- ACCESS CONTROL, CAPTCHA & SAVE-AND-CONTINUE SETTINGS ---
router.patch(
  "/access-settings",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const {
      password,
      clearPassword,
      allowedDomains,
      unavailableMessage,
      honeypotEnabled,
      captchaEnabled,
      captchaProvider,
      captchaSiteKey,
      saveAndContinue,
      requireAuth,
    } = req.body || {};

    const nextAccess: any = { ...(form.accessControl || {}) };
    if (clearPassword) {
      nextAccess.passwordHash = undefined;
      nextAccess.hasPassword = false;
    } else if (typeof password === "string" && password.trim().length > 0) {
      nextAccess.passwordHash = await bcrypt.hash(password.trim(), 10);
      nextAccess.hasPassword = true;
    }

    if (Array.isArray(allowedDomains)) {
      nextAccess.allowedDomains = allowedDomains
        .map((d: string) => String(d).trim().toLowerCase())
        .filter(Boolean);
    }
    if (unavailableMessage !== undefined) {
      nextAccess.unavailableMessage = String(unavailableMessage).slice(0, 500);
    }
    if (typeof honeypotEnabled === "boolean") {
      nextAccess.honeypotEnabled = honeypotEnabled;
    }
    if (typeof captchaEnabled === "boolean") {
      nextAccess.captchaEnabled = captchaEnabled;
    }
    if (captchaProvider) nextAccess.captchaProvider = captchaProvider;
    if (captchaSiteKey !== undefined) {
      nextAccess.captchaSiteKey = String(captchaSiteKey);
    }

    form.accessControl = nextAccess;

    if (typeof requireAuth === "boolean") {
      form.publishingSettings = {
        ...(form.publishingSettings || {}),
        requireAuth,
      };
    }

    if (saveAndContinue && typeof saveAndContinue === "object") {
      form.saveAndContinue = {
        enabled: Boolean(saveAndContinue.enabled),
        expiryDays: Math.max(
          1,
          Math.min(30, Number(saveAndContinue.expiryDays || 7)),
        ),
      };
    }

    await form.save();
    return sendSuccess(
      res,
      {
        accessControl: {
          hasPassword: nextAccess.hasPassword,
          allowedDomains: nextAccess.allowedDomains,
          unavailableMessage: nextAccess.unavailableMessage,
          honeypotEnabled: nextAccess.honeypotEnabled,
          captchaEnabled: nextAccess.captchaEnabled,
          captchaProvider: nextAccess.captchaProvider,
          captchaSiteKey: nextAccess.captchaSiteKey,
        },
        saveAndContinue: form.saveAndContinue,
        requireAuth: form.publishingSettings?.requireAuth,
      },
      "Access & spam settings updated",
    );
  },
);

router.use(workflowAutomationRoutes);

export default router;
