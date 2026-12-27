import { Router, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { FormDraft } from "@/models/FormDraft.model";
import { Submission } from "@/models/Submission.model";
import { SubmissionDedup } from "@/models/SubmissionDedup.model";
import { Notification } from "@/models/Notification.model";
import { config } from "@/config";
import { validateSubmissionAgainstSchema } from "@/utils/submission-validation";
import { enforceSubmissionPlanLimit } from "@/utils/plan-limits";
import {
  dispatchWebhooksInBackground,
  dispatchEmailAutomationsInBackground,
} from "@/utils/automation-dispatcher";
import { sendSuccess, sendError } from "@/utils/response";

const router = Router();

const publicSubmitLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: {
    success: false,
    message: "Too many submissions. Please wait a minute and try again.",
  },
});

function checkDomainRestriction(form: any, req: Request): boolean {
  const allowed: string[] = form.accessControl?.allowedDomains || [];
  if (allowed.length === 0) return true;
  const origin = req.headers.origin || req.headers.referer || "";
  if (!origin) return true; // direct navigation / server-to-server
  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    return allowed.some(
      (d) => hostname === d || hostname.endsWith(`.${d}`),
    );
  } catch {
    return false;
  }
}

async function verifyCaptchaToken(
  form: any,
  token: string | undefined,
): Promise<boolean> {
  if (!form.accessControl?.captchaEnabled) return true;
  if (!token) return false;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (config.nodeEnv === "production") {
      return false;
    }
    // Configurable test/dev fallback when Turnstile secret is not configured
    return token.length >= 6;
  }
  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ secret, response: token }),
      },
    );
    const data: any = await res.json();
    return Boolean(data.success);
  } catch {
    return false;
  }
}

function checkFormAvailability(form: any): {
  available: boolean;
  reason?: string;
  message?: string;
  statusCode?: number;
} {
  if (!form) {
    return {
      available: false,
      reason: "not_found",
      message: "Form not found.",
      statusCode: 404,
    };
  }
  const customMsg = form.accessControl?.unavailableMessage;
  if (form.isSuspended) {
    return {
      available: false,
      reason: "suspended",
      message: customMsg || "This form has been suspended by an administrator.",
      statusCode: 403,
    };
  }
  if (form.status !== "ACTIVE") {
    if (
      form.status === "PUBLISHED" &&
      form.scheduledAt &&
      new Date(form.scheduledAt).getTime() > Date.now()
    ) {
      return {
        available: false,
        reason: "scheduled",
        message: customMsg || "This form is not open for submissions yet.",
        statusCode: 403,
      };
    }
    return {
      available: false,
      reason: "unpublished",
      message: customMsg || "This form is currently unpublished or inactive.",
      statusCode: 404,
    };
  }
  if (form.isPaused) {
    return {
      available: false,
      reason: "paused",
      message: customMsg || "Submissions for this form are currently paused.",
      statusCode: 403,
    };
  }
  const effectiveExpiry = form.expirySettings?.expiresAt || form.expiresAt;
  const expiryDisabled = form.expirySettings?.mode === "never" && !form.expiresAt;
  if (
    !expiryDisabled &&
    effectiveExpiry &&
    new Date(effectiveExpiry).getTime() < Date.now()
  ) {
    return {
      available: false,
      reason: "expired",
      message:
        form.expirySettings?.closedMessage ||
        customMsg ||
        "This form has expired and is no longer accepting responses.",
      statusCode: 403,
    };
  }
  if (
    typeof form.maxResponses === "number" &&
    form.maxResponses > 0 &&
    (form.responseCount || 0) >= form.maxResponses
  ) {
    return {
      available: false,
      reason: "limit_reached",
      message:
        customMsg || "This form has reached its maximum number of responses.",
      statusCode: 403,
    };
  }
  return { available: true };
}

function extractOptionalUser(req: Request): { id?: string; email?: string } | null {
  const token = req.headers.authorization?.split(" ")[1] || req.cookies?.token;
  if (!token) return null;
  try {
    return jwt.verify(token, config.jwtSecret) as { id: string; email: string };
  } catch {
    return null;
  }
}

// GET /api/public/forms/:slug
router.get("/forms/:slug", async (req: Request, res: Response) => {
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
      return res.status(403).json({
        success: false,
        reason: "domain_restricted",
        message: "This form is not permitted on this domain.",
      });
    }

    if (form!.publishingSettings?.requireAuth) {
      const user = extractOptionalUser(req);
      if (!user) {
        return res.status(401).json({
          success: false,
          reason: "auth_required",
          message: "Authentication is required to view this form.",
        });
      }
    }

    // Password protection gate
    if (form!.accessControl?.hasPassword && form!.accessControl?.passwordHash) {
      const accessToken = req.headers["x-form-access-token"] as string;
      let unlocked = false;
      if (accessToken) {
        try {
          const decoded: any = jwt.verify(accessToken, config.jwtSecret);
          if (decoded.formId === form!.id) unlocked = true;
        } catch {}
      }
      if (!unlocked) {
        return res.status(401).json({
          success: false,
          reason: "password_required",
          message: "This form is password protected.",
          form: { title: form!.title },
        });
      }
    }

    const version = await FormVersion.findOne({ _id: form!.currentVersionId });
    if (!version) return sendError(res, "Form schema not found", 404);

    // QR Code scan tracking & gate
    const qrParam = req.query.qr ? String(req.query.qr) : null;
    if (qrParam) {
      if (form!.qrSettings && form!.qrSettings.enabled === false) {
        return res.status(403).json({
          success: false,
          reason: "qr_disabled",
          message: "QR code access has been disabled for this form.",
        });
      }
      await Form.updateOne(
        { _id: form!._id },
        {
          $inc: { views: 1, "qrSettings.scanCount": 1 },
          $set: { "qrSettings.lastScannedAt": new Date() },
        },
      );
    } else {
      await Form.updateOne({ _id: form!._id }, { $inc: { views: 1 } });
    }

    return sendSuccess(res, {
      form: {
        title: form!.title,
        description: form!.description,
        themeConfig: form!.themeConfig,
        saveAndContinue: form!.saveAndContinue,
        captchaEnabled: form!.accessControl?.captchaEnabled,
        captchaSiteKey: form!.accessControl?.captchaSiteKey,
        honeypotEnabled: form!.accessControl?.honeypotEnabled ?? true,
      },
      schema: version.schema,
    });
  } catch (error) {
    console.error("[GET /public/forms/:slug]", error);
    return sendError(res, "Failed to load form");
  }
});

// POST /api/public/forms/:slug/verify-password
router.post(
  "/forms/:slug/verify-password",
  publicSubmitLimiter,
  async (req: Request, res: Response) => {
    try {
      const slugOrId = req.params.slug;
      const form = await Form.findOne({
        $or: [{ slug: slugOrId }, { publicId: slugOrId }],
        deletedAt: null,
      });
      if (!form || !form.accessControl?.passwordHash) {
        return sendError(res, "Form not found", 404);
      }

      const ok = await bcrypt.compare(
        String(req.body?.password || ""),
        form.accessControl.passwordHash,
      );
      if (!ok) {
        return sendError(res, "Incorrect form password", 401);
      }

      const accessToken = jwt.sign({ formId: form.id }, config.jwtSecret, {
        expiresIn: "2h",
      });
      return sendSuccess(res, { accessToken }, "Password verified");
    } catch {
      return sendError(res, "Failed to verify password");
    }
  },
);

// SAVE & CONTINUE LATER: POST /api/public/forms/:slug/draft
router.post("/forms/:slug/draft", async (req: Request, res: Response) => {
  try {
    const slugOrId = req.params.slug;
    const form = await Form.findOne({
      $or: [{ slug: slugOrId }, { publicId: slugOrId }],
      deletedAt: null,
    });
    if (!form) return sendError(res, "Form not found", 404);
    if (!form.saveAndContinue?.enabled) {
      return sendError(res, "Save & continue is not enabled for this form", 403);
    }

    const expiryDays = form.saveAndContinue.expiryDays || 7;
    const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);
    const { values, currentStep, token: existingToken } = req.body || {};

    if (existingToken) {
      const updated = await FormDraft.findOneAndUpdate(
        { token: existingToken, formId: form.id },
        {
          $set: {
            values: values || {},
            currentStep: Number(currentStep || 0),
            expiresAt,
          },
        },
        { new: true },
      );
      if (updated) {
        return sendSuccess(res, {
          token: updated.token,
          expiresAt: updated.expiresAt,
        });
      }
    }

    const token = crypto.randomBytes(24).toString("hex");
    const draft = await FormDraft.create({
      formId: form.id,
      formSlug: form.slug,
      token,
      values: values || {},
      currentStep: Number(currentStep || 0),
      expiresAt,
    });

    return sendSuccess(
      res,
      { token: draft.token, expiresAt: draft.expiresAt },
      "Draft saved",
      201,
    );
  } catch {
    return sendError(res, "Failed to save draft");
  }
});

// GET /api/public/forms/:slug/draft/:token
router.get(
  "/forms/:slug/draft/:token",
  async (req: Request, res: Response) => {
    try {
      const draft = await FormDraft.findOne({
        token: req.params.token,
        expiresAt: { $gt: new Date() },
      });
      if (!draft) {
        return sendError(res, "Draft not found or has expired", 404);
      }
      return sendSuccess(res, {
        values: draft.values,
        currentStep: draft.currentStep,
        expiresAt: draft.expiresAt,
      });
    } catch {
      return sendError(res, "Failed to load draft");
    }
  },
);

// DELETE /api/public/forms/:slug/draft/:token
router.delete(
  "/forms/:slug/draft/:token",
  async (req: Request, res: Response) => {
    try {
      await FormDraft.deleteOne({ token: req.params.token });
      return sendSuccess(res, null, "Draft deleted");
    } catch {
      return sendError(res, "Failed to delete draft");
    }
  },
);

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

export default router;
