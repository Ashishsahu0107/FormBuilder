import { Router, Request, Response } from "express";
import QRCode from "qrcode";
import { v4 as uuidv4 } from "uuid";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { FormApproval } from "@/models/FormApproval.model";
import { AuditLog } from "@/models/AuditLog.model";
import {
  authenticate,
  AuthRequest,
  authorize,
} from "@/middleware/auth.middleware";
import { sendSuccess, sendError } from "@/utils/response";
import { dispatchFormLifecycleWebhook } from "@/utils/automation-dispatcher";
import { enqueueWorkflowTrigger } from "@/utils/workflow-engine";

const router = Router({ mergeParams: true });

const logAction = async (
  formId: string,
  action: string,
  userId: string,
  details?: string,
) => {
  await AuditLog.create({
    resourceId: formId,
    resource: "FORM",
    action,
    userId,
    details: details ? { message: details } : undefined,
  });
};

// POST /api/forms/:id/submit-review
router.post(
  "/:id/submit-review",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);
      if (form.createdBy.toString() !== req.user!.id)
        return sendError(res, "Unauthorized", 403);

      const version = await FormVersion.findOne({ _id: form.currentVersionId });
      if (!version || version.status !== "DRAFT")
        return sendError(
          res,
          "Only DRAFT versions can be submitted for review",
          400,
        );

      version.status = "UNDER_REVIEW";
      await version.save();

      form.status = "UNDER_REVIEW";
      await form.save();

      await FormApproval.create({
        formId: form.id,
        versionId: version.id,
        action: "SUBMITTED_FOR_REVIEW",
        by: req.user!.id,
      });
      await logAction(form.id, "SUBMIT_REVIEW", req.user!.id);
      enqueueWorkflowTrigger({
        form,
        triggerType: "approval_pending",
        idempotencyKey: `approval_pending_${version.id}_${Date.now()}`,
      }).catch(() => {});

      return sendSuccess(res, null, "Form submitted for review");
    } catch (error) {
      console.error("[POST /workflow/submit-review]", error);
      return sendError(res, "Failed to submit form");
    }
  },
);

// POST /api/forms/:id/approve
router.post(
  "/:id/approve",
  authenticate,
  authorize("SUPER_ADMIN", "ADMIN", "APPROVER"),
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      const version = await FormVersion.findOne({ _id: form.currentVersionId });
      if (!version || version.status !== "UNDER_REVIEW")
        return sendError(res, "Form is not under review", 400);

      version.status = "APPROVED";
      version.approvedBy = req.user!.id;
      await version.save();

      form.status = "APPROVED";
      await form.save();

      await FormApproval.create({
        formId: form.id,
        versionId: version.id,
        action: "APPROVED",
        comment: req.body?.comment,
        by: req.user!.id,
      });
      await logAction(form.id, "APPROVE", req.user!.id, req.body?.comment);
      enqueueWorkflowTrigger({
        form,
        triggerType: "form_approved",
        idempotencyKey: `form_approved_${version.id}_${Date.now()}`,
      }).catch(() => {});

      return sendSuccess(res, null, "Form approved");
    } catch (error) {
      console.error("[POST /workflow/approve]", error);
      return sendError(res, "Failed to approve form");
    }
  },
);

// POST /api/forms/:id/reject
router.post(
  "/:id/reject",
  authenticate,
  authorize("SUPER_ADMIN", "ADMIN", "APPROVER"),
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.body?.comment)
        return sendError(res, "Comment is required for rejection", 400);

      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      const version = await FormVersion.findOne({ _id: form.currentVersionId });
      if (!version || version.status !== "UNDER_REVIEW")
        return sendError(res, "Form is not under review", 400);

      version.status = "DRAFT";
      await version.save();

      form.status = "DRAFT";
      await form.save();

      await FormApproval.create({
        formId: form.id,
        versionId: version.id,
        action: "REJECTED",
        comment: req.body.comment,
        by: req.user!.id,
      });
      await logAction(form.id, "REJECT", req.user!.id, req.body.comment);
      enqueueWorkflowTrigger({
        form,
        triggerType: "form_rejected",
        idempotencyKey: `form_rejected_${version.id}_${Date.now()}`,
      }).catch(() => {});

      return sendSuccess(res, null, "Form rejected");
    } catch (error) {
      console.error("[POST /workflow/reject]", error);
      return sendError(res, "Failed to reject form");
    }
  },
);

// POST /api/forms/:id/publish
router.post(
  "/:id/publish",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      const isAdmin =
        req.user!.role === "SUPER_ADMIN" || req.user!.role === "ADMIN";
      if (!isAdmin && form.createdBy.toString() !== req.user!.id) {
        return sendError(res, "Unauthorized to publish this form", 403);
      }

      const version = await FormVersion.findOne({ _id: form.currentVersionId });
      if (!version) return sendError(res, "Form version not found", 404);

      const totalFields = (version.schema?.sections || []).reduce(
        (sum: number, s: any) => sum + (s.fields?.length || 0),
        0,
      );
      if (totalFields === 0) {
        return sendError(
          res,
          "Cannot publish an empty form. Add at least one field first.",
          400,
        );
      }

      const {
        maxResponses,
        expiresAt,
        scheduledAt,
        isPaused,
        publishingSettings,
      } = req.body || {};

      if (!form.publicId) {
        form.publicId = uuidv4().slice(0, 8);
      }
      if (maxResponses !== undefined) {
        form.maxResponses = maxResponses ? Number(maxResponses) : undefined;
      }
      if (expiresAt !== undefined) {
        form.expiresAt = expiresAt ? new Date(expiresAt) : undefined;
      }
      if (scheduledAt !== undefined) {
        form.scheduledAt = scheduledAt ? new Date(scheduledAt) : undefined;
      }
      if (isPaused !== undefined) form.isPaused = Boolean(isPaused);
      if (publishingSettings && typeof publishingSettings === "object") {
        form.publishingSettings = {
          ...(form.publishingSettings || {}),
          ...publishingSettings,
        };
      }

      const isScheduledFuture =
        form.scheduledAt && form.scheduledAt.getTime() > Date.now();

      version.status = "PUBLISHED";
      version.publishedAt = new Date();
      await version.save();

      form.status = isScheduledFuture ? "PUBLISHED" : "ACTIVE";
      form.publishedAt = new Date();
      if (!isScheduledFuture) form.isPaused = false;
      await form.save();

      await logAction(form.id, "PUBLISH", req.user!.id);
      if (!isScheduledFuture) {
        dispatchFormLifecycleWebhook(form, "form.published");
      }
      return sendSuccess(
        res,
        form,
        isScheduledFuture
          ? "Form scheduled for publishing"
          : "Form published and active",
      );
    } catch (error) {
      console.error("[POST /workflow/publish]", error);
      return sendError(res, "Failed to publish form");
    }
  },
);

// POST /api/forms/:id/unpublish
router.post(
  "/:id/unpublish",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      const isAdmin =
        req.user!.role === "SUPER_ADMIN" || req.user!.role === "ADMIN";
      if (!isAdmin && form.createdBy.toString() !== req.user!.id) {
        return sendError(res, "Unauthorized", 403);
      }

      form.status = "DEACTIVATED";
      form.isPaused = true;
      await form.save();

      await logAction(form.id, "UNPUBLISH", req.user!.id);
      dispatchFormLifecycleWebhook(form, "form.closed");
      return sendSuccess(res, form, "Form unpublished");
    } catch {
      return sendError(res, "Failed to unpublish form");
    }
  },
);

// POST /api/forms/:id/republish
router.post(
  "/:id/republish",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      const isAdmin =
        req.user!.role === "SUPER_ADMIN" || req.user!.role === "ADMIN";
      if (!isAdmin && form.createdBy.toString() !== req.user!.id) {
        return sendError(res, "Unauthorized", 403);
      }

      form.status = "ACTIVE";
      form.isPaused = false;
      form.publishedAt = form.publishedAt || new Date();
      await form.save();

      await logAction(form.id, "REPUBLISH", req.user!.id);
      return sendSuccess(res, form, "Form republished");
    } catch {
      return sendError(res, "Failed to republish form");
    }
  },
);

// PATCH /api/forms/:id/publishing-settings
router.patch(
  "/:id/publishing-settings",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      const isAdmin =
        req.user!.role === "SUPER_ADMIN" || req.user!.role === "ADMIN";
      if (!isAdmin && form.createdBy.toString() !== req.user!.id) {
        return sendError(res, "Unauthorized", 403);
      }

      const {
        maxResponses,
        expiresAt,
        scheduledAt,
        isPaused,
        publishingSettings,
      } = req.body || {};

      if (maxResponses !== undefined) {
        form.maxResponses = maxResponses ? Number(maxResponses) : undefined;
      }
      if (expiresAt !== undefined) {
        form.expiresAt = expiresAt ? new Date(expiresAt) : undefined;
      }
      if (scheduledAt !== undefined) {
        form.scheduledAt = scheduledAt ? new Date(scheduledAt) : undefined;
      }
      if (isPaused !== undefined) form.isPaused = Boolean(isPaused);
      if (publishingSettings && typeof publishingSettings === "object") {
        form.publishingSettings = {
          ...(form.publishingSettings || {}),
          ...publishingSettings,
        };
      }

      await form.save();
      return sendSuccess(res, form, "Publishing settings updated");
    } catch {
      return sendError(res, "Failed to update publishing settings");
    }
  },
);

// GET /api/forms/:id/qrcode
router.get(
  "/:id/qrcode",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      const baseUrl =
        (req.query.origin as string) || process.env.CLIENT_URL || "http://localhost:5173";
      const publicUrl = `${baseUrl}/forms/${form.slug}`;
      const qrDataUrl = await QRCode.toDataURL(publicUrl, {
        width: 320,
        margin: 2,
      });

      return sendSuccess(res, { publicUrl, qrDataUrl });
    } catch {
      return sendError(res, "Failed to generate QR code");
    }
  },
);

// POST /api/forms/:id/activate
router.post(
  "/:id/activate",
  authenticate,
  authorize("SUPER_ADMIN", "ADMIN"),
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);
      if (form.status !== "PUBLISHED" && form.status !== "DEACTIVATED")
        return sendError(res, "Invalid status for activation", 400);

      form.status = "ACTIVE";
      await form.save();

      await logAction(form.id, "ACTIVATE", req.user!.id);
      return sendSuccess(
        res,
        null,
        "Form is now active and ready for submissions",
      );
    } catch (error) {
      return sendError(res, "Failed to activate form");
    }
  },
);

// POST /api/forms/:id/deactivate
router.post(
  "/:id/deactivate",
  authenticate,
  authorize("SUPER_ADMIN", "ADMIN"),
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);
      if (form.status !== "ACTIVE")
        return sendError(res, "Only ACTIVE forms can be deactivated", 400);

      form.status = "DEACTIVATED";
      await form.save();

      await logAction(form.id, "DEACTIVATE", req.user!.id);
      return sendSuccess(res, null, "Form deactivated");
    } catch (error) {
      return sendError(res, "Failed to deactivate form");
    }
  },
);

export default router;
