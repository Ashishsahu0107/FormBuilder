import { Router, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { FormDraft } from "@/models/FormDraft.model";
import { FormAnalyticsEvent } from "@/models/FormAnalyticsEvent.model";
import { config } from "@/config";
import { sendSuccess, sendError } from "@/utils/response";
import {
  checkDomainRestriction,
  checkFormAvailability,
  computeVisitorHash,
  detectDevice,
  extractOptionalUser,
  extractReferrer,
} from "./public.helpers";
import publicSubmitRoutes from "./public.submit.routes";
import publicTrackRoutes from "./public.track.routes";

const router = Router();

const publicSubmitLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: {
    success: false,
    message: "Too many submissions. Please wait a minute and try again.",
  },
});

const publicReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { success: false, message: "Too many requests. Please wait a minute and try again." },
});

router.get("/forms/:slug", publicReadLimiter, async (req: Request, res: Response) => {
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
      if (
        form!.qrSettings?.token &&
        qrParam !== "1" &&
        qrParam !== form!.qrSettings.token
      ) {
        return res.status(403).json({
          success: false,
          reason: "qr_invalid",
          message: "This QR code link has expired or been regenerated.",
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

    // Privacy-conscious view tracking (respect DNT)
    if (req.headers.dnt !== "1") {
      const visitorHash = computeVisitorHash(req);
      const sessionId =
        typeof req.headers["x-analytics-session"] === "string"
          ? req.headers["x-analytics-session"].slice(0, 64)
          : undefined;
      const recentWindow = new Date(Date.now() - 5 * 60 * 1000);
      const dupCheck: Record<string, unknown> = sessionId
        ? { formId: form!.id, eventType: "view", sessionId }
        : {
            formId: form!.id,
            eventType: "view",
            visitorHash,
            createdAt: { $gte: recentWindow },
          };
      const exists = await FormAnalyticsEvent.exists(dupCheck);
      if (!exists) {
        await FormAnalyticsEvent.create({
          formId: form!.id,
          workspaceId: form!.workspaceId || "default",
          visitorHash,
          sessionId,
          eventType: "view",
          device: detectDevice(req.headers["user-agent"]),
          referrer: extractReferrer(req, Boolean(qrParam)),
        }).catch(() => {});
      }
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


router.use(publicSubmitRoutes);
router.use(publicTrackRoutes);

export default router;
