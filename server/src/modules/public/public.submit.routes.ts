import { Router, Request, Response } from "express";
import crypto from "crypto";
import rateLimit from "express-rate-limit";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { FormDraft } from "@/models/FormDraft.model";
import { Submission } from "@/models/Submission.model";
import { SubmissionDedup } from "@/models/SubmissionDedup.model";
import { FormAnalyticsEvent } from "@/models/FormAnalyticsEvent.model";
import { Notification } from "@/models/Notification.model";
import { validateSubmissionAgainstSchema } from "@/utils/submission-validation";
import { enforceSubmissionPlanLimit } from "@/utils/plan-limits";
import {
  dispatchWebhooksInBackground,
  dispatchEmailAutomationsInBackground,
} from "@/utils/automation-dispatcher";
import { enqueueWorkflowTrigger } from "@/utils/workflow-engine";
import { sendSuccess, sendError } from "@/utils/response";
import {
  checkDomainRestriction,
  checkFormAvailability,
  computeVisitorHash,
  detectDevice,
  extractOptionalUser,
  extractReferrer,
  verifyCaptchaToken,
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

// POST /api/public/forms/:slug/submit
router.post(
  "/forms/:slug/submit",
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

      if (!checkDomainRestriction(form, req)) {
        return sendError(res, "Domain not permitted", 403);
      }

      // Honeypot spam check
      if (form!.accessControl?.honeypotEnabled !== false && req.body?._hp_field) {
        return sendError(res, "Spam detected", 400);
      }

      // CAPTCHA verification
      const captchaOk = await verifyCaptchaToken(
        form,
        req.body?.captchaToken,
      );
      if (!captchaOk) {
        return sendError(res, "CAPTCHA verification failed", 400);
      }

      const authUser = extractOptionalUser(req);
      if (form!.publishingSettings?.requireAuth && !authUser) {
        return sendError(
          res,
          "Authentication is required to submit this form.",
          401,
        );
      }

      if (form!.publishingSettings?.allowMultipleResponses === false) {
        const dupQuery: Record<string, unknown> = { formId: form!.id };
        if (authUser?.id) dupQuery["respondent.userId"] = authUser.id;
        else if (req.ip) dupQuery["metadata.ipAddress"] = req.ip;
        const existing = await Submission.findOne(dupQuery).select("_id").lean();
        if (existing) {
          return sendError(
            res,
            "You have already submitted a response to this form.",
            409,
          );
        }
      }

      const version = await FormVersion.findOne({
        _id: form!.currentVersionId,
      });
      if (!version) return sendError(res, "Form schema not found", 404);

      const rawValues =
        req.body && typeof req.body.values === "object"
          ? req.body.values
          : req.body || {};

      // Idempotency check for offline sync / duplicate network retry
      const clientSubmissionId =
        typeof req.body?.clientSubmissionId === "string" &&
        req.body.clientSubmissionId.trim()
          ? req.body.clientSubmissionId.trim()
          : undefined;

      if (clientSubmissionId) {
        const existingSync = await Submission.findOne({
          formId: form!.id,
          clientSubmissionId,
        }).lean();
        if (existingSync) {
          return sendSuccess(
            res,
            {
              submissionId: existingSync._id,
              referenceNumber: existingSync.referenceNumber,
              alreadySynced: true,
            },
            "Submission already synchronized",
            200,
          );
        }
      }

      const validation = validateSubmissionAgainstSchema(
        version.schema,
        rawValues,
      );
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: "Validation failed. Please check the highlighted fields.",
          errors: validation.errors,
        });
      }

      // Extract & normalize email / mobile for One Response Per User enforcement
      let extractedEmail =
        typeof req.body?.respondentEmail === "string"
          ? req.body.respondentEmail
          : authUser?.email || "";
      let extractedMobile =
        typeof req.body?.respondentMobile === "string"
          ? req.body.respondentMobile
          : "";

      for (const sec of version.schema?.sections || []) {
        for (const f of sec.fields || []) {
          const val = validation.sanitizedValues[f.id];
          if (!val) continue;
          if (!extractedEmail && f.type === "email") {
            extractedEmail = String(val);
          }
          if (!extractedMobile && f.type === "phone") {
            extractedMobile = String(val);
          }
        }
      }

      const normalizedEmail = extractedEmail
        ? extractedEmail.trim().toLowerCase()
        : undefined;
      const normalizedMobile = extractedMobile
        ? extractedMobile.replace(/[\s\-().]/g, "")
        : undefined;

      const dupMode = form!.duplicatePrevention?.mode || "none";
      const dupMsg =
        form!.duplicatePrevention?.message ||
        "You have already submitted a response to this form.";
      const acquiredLocks: { keyType: "email" | "mobile"; keyValue: string }[] =
        [];

      if (dupMode === "email" || dupMode === "both") {
        if (!normalizedEmail) {
          return res.status(400).json({
            success: false,
            reason: "email_required",
            message: "A valid email address is required to submit this form.",
          });
        }
        const existingEmailSub = await Submission.findOne({
          formId: form!.id,
          normalizedEmail,
        }).lean();
        if (existingEmailSub) {
          return res.status(409).json({
            success: false,
            reason: "duplicate_submission",
            message: dupMsg,
          });
        }
        try {
          await SubmissionDedup.create({
            formId: form!.id,
            keyType: "email",
            keyValue: normalizedEmail,
          });
          acquiredLocks.push({ keyType: "email", keyValue: normalizedEmail });
        } catch (err: any) {
          if (err?.code === 11000) {
            return res.status(409).json({
              success: false,
              reason: "duplicate_submission",
              message: dupMsg,
            });
          }
          throw err;
        }
      }

      if (dupMode === "mobile" || dupMode === "both") {
        if (!normalizedMobile || normalizedMobile.length < 7) {
          for (const lk of acquiredLocks) {
            await SubmissionDedup.deleteOne({
              formId: form!.id,
              keyType: lk.keyType,
              keyValue: lk.keyValue,
            }).catch(() => {});
          }
          return res.status(400).json({
            success: false,
            reason: "mobile_required",
            message: "A valid mobile number is required to submit this form.",
          });
        }
        const existingMobSub = await Submission.findOne({
          formId: form!.id,
          normalizedMobile,
        }).lean();
        if (existingMobSub) {
          for (const lk of acquiredLocks) {
            await SubmissionDedup.deleteOne({
              formId: form!.id,
              keyType: lk.keyType,
              keyValue: lk.keyValue,
            }).catch(() => {});
          }
          return res.status(409).json({
            success: false,
            reason: "duplicate_submission",
            message: dupMsg,
          });
        }
        try {
          await SubmissionDedup.create({
            formId: form!.id,
            keyType: "mobile",
            keyValue: normalizedMobile,
          });
          acquiredLocks.push({ keyType: "mobile", keyValue: normalizedMobile });
        } catch (err: any) {
          for (const lk of acquiredLocks) {
            await SubmissionDedup.deleteOne({
              formId: form!.id,
              keyType: lk.keyType,
              keyValue: lk.keyValue,
            }).catch(() => {});
          }
          if (err?.code === 11000) {
            return res.status(409).json({
              success: false,
              reason: "duplicate_submission",
              message: dupMsg,
            });
          }
          throw err;
        }
      }

      const planLimit = await enforceSubmissionPlanLimit(
        form!.createdBy.toString(),
      );
      if (!planLimit.allowed) {
        return sendError(
          res,
          planLimit.message || "Submission limit reached",
          403,
        );
      }

      const atomicFilter: Record<string, unknown> = {
        _id: form!._id,
        status: "ACTIVE",
        isPaused: { $ne: true },
        deletedAt: null,
      };
      if (typeof form!.maxResponses === "number" && form!.maxResponses > 0) {
        atomicFilter.$expr = { $lt: ["$responseCount", form!.maxResponses] };
      }

      const updatedForm = await Form.findOneAndUpdate(
        atomicFilter,
        { $inc: { responseCount: 1 } },
        { new: true },
      );

      if (!updatedForm) {
        return res.status(403).json({
          success: false,
          reason: "limit_reached",
          message:
            "This form is no longer accepting responses or has reached its limit.",
        });
      }

      if (req.headers.dnt !== "1") {
        const visitorHash = computeVisitorHash(req);
        const sessionId =
          typeof req.body?.sessionId === "string"
            ? req.body.sessionId.slice(0, 64)
            : undefined;
        const durationMs =
          typeof req.body?.durationMs === "number" &&
          req.body.durationMs >= 0 &&
          req.body.durationMs < 86_400_000
            ? Math.round(req.body.durationMs)
            : undefined;
        FormAnalyticsEvent.create({
          formId: form!.id,
          workspaceId: form!.workspaceId || "default",
          visitorHash,
          sessionId,
          eventType: "submit",
          device: detectDevice(req.headers["user-agent"]),
          referrer: extractReferrer(req),
          durationMs,
        }).catch(() => {});
      }

      const now = new Date();
      const year = now.getFullYear();
      const referenceNumber = `FORM-${year}-${updatedForm.responseCount
        .toString()
        .padStart(4, "0")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const submission = await Submission.create({
        formId: form!.id,
        formVersionId: version.id,
        formSlug: form!.slug,
        workspaceId: form!.workspaceId || "default",
        clientSubmissionId,
        normalizedEmail,
        normalizedMobile,
        data: validation.sanitizedValues,
        respondent: {
          userId: authUser?.id,
          email: normalizedEmail || authUser?.email,
        },
        metadata: {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
          submittedAt: now,
        },
        referenceNumber,
        isRead: false,
        isStarred: false,
        isArchived: false,
        submittedAt: now,
      });

      // Delete draft token if submitted from Save & Continue
      if (req.body?.draftToken) {
        FormDraft.deleteOne({ token: req.body.draftToken }).catch(() => {});
      }

      if (form!.publishingSettings?.notifyOnSubmission !== false) {
        Notification.create({
          userId: form!.createdBy,
          title: "New Form Response",
          message: `${form!.title} received submission ${referenceNumber}.`,
          type: "success",
          link: `/forms/${form!.id}/submissions/${submission._id}`,
        }).catch(() => {});
      }

      // Non-blocking background dispatch for Webhooks & Email Automations
      dispatchWebhooksInBackground(form!, submission, "form.submission.created");
      dispatchEmailAutomationsInBackground(form!, submission);
      enqueueWorkflowTrigger({
        form: form!,
        submission,
        triggerType: "form_submitted",
        idempotencyKey: `sub_${String(submission._id)}`,
      }).catch(() => {});

      return sendSuccess(
        res,
        {
          submissionId: submission._id,
          referenceNumber: submission.referenceNumber,
        },
        "Form submitted successfully",
        201,
      );
    } catch (error) {
      console.error("[POST /public/forms/:slug/submit]", error);
      return sendError(res, "Failed to submit form");
    }
  },
);


export default router;
