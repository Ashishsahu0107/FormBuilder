import { Router, Request, Response } from "express";
import QRCode from "qrcode";
import { v4 as uuidv4 } from "uuid";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { FormApproval } from "@/models/FormApproval.model";
import {
  authenticate,
  AuthRequest,
  authorize,
} from "@/middleware/auth.middleware";
import { sendSuccess, sendError } from "@/utils/response";
import { dispatchFormLifecycleWebhook } from "@/utils/automation-dispatcher";
import { enqueueWorkflowTrigger } from "@/utils/workflow-engine";
import {
  logWorkflowAction,
  notifyApprovalStakeholders,
} from "./workflow.helpers";

const router = Router({ mergeParams: true });
const logAction = logWorkflowAction;

// POST /api/forms/:id/submit-review
router.post(
  "/:id/submit-review",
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

      const version = await FormVersion.findOne({ _id: form.currentVersionId });
      if (
        !version ||
        (!["DRAFT", "REJECTED"].includes(version.status) &&
          form.status !== "REJECTED")
      ) {
        return sendError(
          res,
          "Only DRAFT or REJECTED forms can be submitted for approval",
          400,
        );
      }

      const prevStatus =
        form.status === "REJECTED" ? "REJECTED" : version.status;
      const comment =
        typeof req.body?.comment === "string"
          ? req.body.comment.trim().slice(0, 1000)
          : undefined;

      version.status = "SUBMITTED";
      await version.save();

      form.status = "SUBMITTED";
      await form.save();

      await FormApproval.create({
        formId: form.id,
        versionId: version.id,
        action: prevStatus === "REJECTED" ? "RESUBMITTED" : "SUBMITTED",
        fromStatus: prevStatus,
        toStatus: "SUBMITTED",
        comment,
        by: req.user!.id,
      });
      await logAction(form.id, "SUBMIT_REVIEW", req.user!.id, comment);
      await notifyApprovalStakeholders({
        formId: form.id,
        formTitle: form.title,
        ownerId: String(form.createdBy),
        actorId: req.user!.id,
        title:
          prevStatus === "REJECTED"
            ? "Form Resubmitted for Approval"
            : "Form Submitted for Approval",
        message: `"${form.title}" has been ${prevStatus === "REJECTED" ? "resubmitted" : "submitted"} for review.`,
        type: "info",
        notifyReviewers: true,
      }).catch(() => {});
      enqueueWorkflowTrigger({
        form,
        triggerType: "approval_pending",
        idempotencyKey: `approval_pending_${version.id}_${Date.now()}`,
      }).catch(() => {});

      return sendSuccess(
        res,
        { status: form.status },
        "Form submitted for approval",
      );
    } catch (error) {
      console.error("[POST /workflow/submit-review]", error);
      return sendError(res, "Failed to submit form");
    }
  },
);

// POST /api/forms/:id/start-review
router.post(
  "/:id/start-review",
  authenticate,
  authorize("SUPER_ADMIN", "ADMIN", "APPROVER"),
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      const version = await FormVersion.findOne({ _id: form.currentVersionId });
      if (!version || version.status !== "SUBMITTED") {
        return sendError(res, "Only SUBMITTED forms can move to Under Review", 400);
      }

      const comment =
        typeof req.body?.comment === "string"
          ? req.body.comment.trim().slice(0, 1000)
          : undefined;

      version.status = "UNDER_REVIEW";
      await version.save();

      form.status = "UNDER_REVIEW";
      await form.save();

      await FormApproval.create({
        formId: form.id,
        versionId: version.id,
        action: "UNDER_REVIEW",
        fromStatus: "SUBMITTED",
        toStatus: "UNDER_REVIEW",
        comment,
        by: req.user!.id,
      });
      await logAction(form.id, "START_REVIEW", req.user!.id, comment);
      await notifyApprovalStakeholders({
        formId: form.id,
        formTitle: form.title,
        ownerId: String(form.createdBy),
        actorId: req.user!.id,
        title: "Form Under Review",
        message: `"${form.title}" is now under review.`,
        type: "info",
        notifyOwner: true,
      }).catch(() => {});

      return sendSuccess(res, { status: form.status }, "Form is now under review");
    } catch (error) {
      console.error("[POST /workflow/start-review]", error);
      return sendError(res, "Failed to start review");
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

      if (
        req.user!.role === "APPROVER" &&
        String(form.createdBy) === req.user!.id
      ) {
        return sendError(res, "You cannot approve your own form", 403);
      }

      const version = await FormVersion.findOne({ _id: form.currentVersionId });
      if (!version || !["SUBMITTED", "UNDER_REVIEW"].includes(version.status)) {
        return sendError(res, "Form is not pending approval", 400);
      }

      const prevStatus = version.status;
      const comment =
        typeof req.body?.comment === "string"
          ? req.body.comment.trim().slice(0, 1000)
          : undefined;

      version.status = "APPROVED";
      version.approvedBy = req.user!.id;
      await version.save();

      form.status = "APPROVED";
      await form.save();

      await FormApproval.create({
        formId: form.id,
        versionId: version.id,
        action: "APPROVED",
        fromStatus: prevStatus,
        toStatus: "APPROVED",
        comment,
        by: req.user!.id,
      });
      await logAction(form.id, "APPROVE", req.user!.id, comment);
      await notifyApprovalStakeholders({
        formId: form.id,
        formTitle: form.title,
        ownerId: String(form.createdBy),
        actorId: req.user!.id,
        title: "Form Approved",
        message: `"${form.title}" has been approved and is ready to publish.`,
        type: "success",
        notifyOwner: true,
      }).catch(() => {});
      enqueueWorkflowTrigger({
        form,
        triggerType: "form_approved",
        idempotencyKey: `form_approved_${version.id}_${Date.now()}`,
      }).catch(() => {});

      return sendSuccess(res, { status: form.status }, "Form approved");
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
      const comment =
        typeof req.body?.comment === "string" ? req.body.comment.trim() : "";
      if (!comment) {
        return sendError(res, "Rejection reason is required", 400);
      }

      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      if (
        req.user!.role === "APPROVER" &&
        String(form.createdBy) === req.user!.id
      ) {
        return sendError(res, "You cannot reject your own form", 403);
      }

      const version = await FormVersion.findOne({ _id: form.currentVersionId });
      if (!version || !["SUBMITTED", "UNDER_REVIEW"].includes(version.status)) {
        return sendError(res, "Form is not pending approval", 400);
      }

      const prevStatus = version.status;
      version.status = "REJECTED";
      await version.save();

      form.status = "REJECTED";
      await form.save();

      await FormApproval.create({
        formId: form.id,
        versionId: version.id,
        action: "REJECTED",
        fromStatus: prevStatus,
        toStatus: "REJECTED",
        comment: comment.slice(0, 1000),
        by: req.user!.id,
      });
      await logAction(form.id, "REJECT", req.user!.id, comment);
      await notifyApprovalStakeholders({
        formId: form.id,
        formTitle: form.title,
        ownerId: String(form.createdBy),
        actorId: req.user!.id,
        title: "Form Rejected",
        message: `"${form.title}" was rejected: ${comment.slice(0, 140)}`,
        type: "warning",
        notifyOwner: true,
      }).catch(() => {});
      enqueueWorkflowTrigger({
        form,
        triggerType: "form_rejected",
        idempotencyKey: `form_rejected_${version.id}_${Date.now()}`,
      }).catch(() => {});

      return sendSuccess(res, { status: form.status }, "Form rejected");
    } catch (error) {
      console.error("[POST /workflow/reject]", error);
      return sendError(res, "Failed to reject form");
    }
  },
);

// POST /api/forms/:id/approval-comment
router.post(
  "/:id/approval-comment",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const comment =
        typeof req.body?.comment === "string" ? req.body.comment.trim() : "";
      if (!comment) {
        return sendError(res, "Comment is required", 400);
      }

      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      const isReviewer = ["SUPER_ADMIN", "ADMIN", "APPROVER"].includes(
        req.user!.role,
      );
      const isOwner = String(form.createdBy) === req.user!.id;
      if (!isReviewer && !isOwner) {
        return sendError(res, "Unauthorized to comment on this form", 403);
      }

      const entry = await FormApproval.create({
        formId: form.id,
        versionId: form.currentVersionId || form.id,
        action: "COMMENT",
        fromStatus: form.status,
        toStatus: form.status,
        comment: comment.slice(0, 1000),
        by: req.user!.id,
      });

      await notifyApprovalStakeholders({
        formId: form.id,
        formTitle: form.title,
        ownerId: String(form.createdBy),
        actorId: req.user!.id,
        title: "New Review Comment",
        message: `New comment on "${form.title}": ${comment.slice(0, 120)}`,
        type: "info",
        notifyOwner: !isOwner,
        notifyReviewers: isOwner,
      }).catch(() => {});

      const populated = await FormApproval.findById(entry.id)
        .populate("by", "name email role")
        .lean();
      return sendSuccess(res, populated, "Comment added", 201);
    } catch (error) {
      console.error("[POST /workflow/approval-comment]", error);
      return sendError(res, "Failed to add comment");
    }
  },
);

// GET /api/forms/:id/approvals
router.get(
  "/:id/approvals",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      const isReviewer = ["SUPER_ADMIN", "ADMIN", "APPROVER"].includes(
        req.user!.role,
      );
      const isOwner = String(form.createdBy) === req.user!.id;
      if (!isReviewer && !isOwner) {
        return sendError(res, "Unauthorized to view approval history", 403);
      }

      const history = await FormApproval.find({ formId: form.id })
        .sort({ createdAt: -1 })
        .populate("by", "name email role")
        .lean();

      return sendSuccess(
        res,
        history.map((h: any) => ({ ...h, id: String(h._id) })),
      );
    } catch (error) {
      console.error("[GET /workflow/approvals]", error);
      return sendError(res, "Failed to load approval history");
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
