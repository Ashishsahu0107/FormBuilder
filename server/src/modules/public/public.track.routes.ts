import { Router, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { Submission } from "@/models/Submission.model";
import { FormAnalyticsEvent } from "@/models/FormAnalyticsEvent.model";
import { validateSubmissionAgainstSchema } from "@/utils/submission-validation";
import { dispatchWebhooksInBackground } from "@/utils/automation-dispatcher";
import { sendSuccess, sendError } from "@/utils/response";
import {
  checkFormAvailability,
  computeVisitorHash,
  detectDevice,
  extractReferrer,
} from "./public.helpers";

const router = Router();

const publicSubmitLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { success: false, message: "Too many submissions. Please wait a minute and try again." },
});

const publicTrackLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { success: false, message: "Too many tracking events." },
});

// POST /api/public/forms/:slug/sync (Offline queue batch synchronization)
router.post(
  "/forms/:slug/sync",
  publicSubmitLimiter,
  async (req: Request, res: Response) => {
    try {
      const slugOrId = req.params.slug;
      const form = await Form.findOne({
        $or: [{ slug: slugOrId }, { publicId: slugOrId }],
        deletedAt: null,
      });

      const availability = checkFormAvailability(form);
      if (!availability.available) {
        return res.status(availability.statusCode || 404).json({
          success: false,
          reason: availability.reason,
          message: availability.message,
        });
      }

      const version = await FormVersion.findOne({ _id: form!.currentVersionId });
      if (!version) return sendError(res, "Form schema not found", 404);

      const items = Array.isArray(req.body?.submissions)
        ? req.body.submissions
        : [];
      const results: {
        clientSubmissionId: string;
        status: "synced" | "duplicate" | "failed";
        referenceNumber?: string;
        error?: string;
      }[] = [];

      for (const item of items.slice(0, 25)) {
        const cId = String(item?.clientSubmissionId || "");
        if (!cId) {
          results.push({
            clientSubmissionId: "",
            status: "failed",
            error: "Missing clientSubmissionId",
          });
          continue;
        }

        const existing = await Submission.findOne({
          formId: form!.id,
          clientSubmissionId: cId,
        }).lean();

        if (existing) {
          results.push({
            clientSubmissionId: cId,
            status: "synced",
            referenceNumber: existing.referenceNumber,
          });
          continue;
        }

        const validation = validateSubmissionAgainstSchema(
          version.schema,
          item?.values || {},
        );
        if (!validation.valid) {
          results.push({
            clientSubmissionId: cId,
            status: "failed",
            error: "Validation failed",
          });
          continue;
        }

        const updatedForm = await Form.findOneAndUpdate(
          { _id: form!._id, status: "ACTIVE", deletedAt: null },
          { $inc: { responseCount: 1 } },
          { returnDocument: "after" },
        );
        if (!updatedForm) {
          results.push({
            clientSubmissionId: cId,
            status: "failed",
            error: "Form closed",
          });
          continue;
        }

        const now = new Date();
        const referenceNumber = `FORM-${now.getFullYear()}-${updatedForm.responseCount
          .toString()
          .padStart(4, "0")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

        const sub = await Submission.create({
          formId: form!.id,
          formVersionId: version.id,
          formSlug: form!.slug,
          workspaceId: form!.workspaceId || "default",
          clientSubmissionId: cId,
          data: validation.sanitizedValues,
          metadata: {
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
            submittedAt: now,
          },
          referenceNumber,
          submittedAt: now,
        });

        dispatchWebhooksInBackground(form!, sub, "form.submission.created");
        results.push({
          clientSubmissionId: cId,
          status: "synced",
          referenceNumber,
        });
      }

      return sendSuccess(res, { results }, "Offline sync processed");
    } catch (error) {
      console.error("[POST /public/forms/:slug/sync]", error);
      return sendError(res, "Failed to sync offline submissions");
    }
  },
);

// POST /api/public/forms/:slug/track
router.post(
  "/forms/:slug/track",
  publicTrackLimiter,
  async (req: Request, res: Response) => {
    try {
      if (req.headers.dnt === "1" || req.body?.consent === false) {
        return sendSuccess(res, { tracked: false });
      }
      const slugOrId = req.params.slug;
      const form = await Form.findOne({
        $or: [{ slug: slugOrId }, { publicId: slugOrId }],
        status: "ACTIVE",
        deletedAt: null,
      })
        .select("_id workspaceId")
        .lean();

      if (!form) {
        return sendError(res, "Form not found", 404);
      }

      const eventType = req.body?.eventType;
      if (eventType !== "step" && eventType !== "abandon") {
        return sendError(res, "Invalid tracking eventType", 400);
      }

      const sessionId =
        typeof req.body?.sessionId === "string"
          ? req.body.sessionId.slice(0, 64)
          : undefined;
      const stepIndex =
        typeof req.body?.stepIndex === "number"
          ? Math.max(0, Math.min(100, Math.round(req.body.stepIndex)))
          : 0;
      const stepTitle =
        typeof req.body?.stepTitle === "string"
          ? req.body.stepTitle.slice(0, 160)
          : undefined;
      const durationMs =
        typeof req.body?.durationMs === "number" &&
        req.body.durationMs >= 0 &&
        req.body.durationMs < 86_400_000
          ? Math.round(req.body.durationMs)
          : undefined;

      const visitorHash = computeVisitorHash(req);

      if (sessionId) {
        const dup = await FormAnalyticsEvent.exists({
          formId: String(form._id),
          sessionId,
          eventType,
          stepIndex,
        });
        if (dup) {
          return sendSuccess(res, { tracked: false, deduplicated: true });
        }
      }

      await FormAnalyticsEvent.create({
        formId: String(form._id),
        workspaceId: form.workspaceId || "default",
        visitorHash,
        sessionId,
        eventType,
        stepIndex,
        stepTitle,
        device: detectDevice(req.headers["user-agent"]),
        referrer: extractReferrer(req),
        durationMs,
      });

      return sendSuccess(res, { tracked: true });
    } catch {
      return sendError(res, "Failed to record analytics event");
    }
  },
);



export default router;
