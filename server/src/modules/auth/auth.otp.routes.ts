import { Router, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { User } from "@/models/User.model";
import { EmailOtp } from "@/models/EmailOtp.model";
import { PlatformSettings } from "@/models/PlatformSettings.model";
import { validate } from "@/middleware/validate.middleware";
import { sendSuccess, sendError } from "@/utils/response";
import { sendOtpEmail } from "@/utils/email";
import { createAuthSession } from "@/utils/session";

const router = Router();

const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: "Too many OTP requests. Please try again later.",
  },
});

const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: {
    success: false,
    message: "Too many verification attempts. Please try again later.",
  },
});

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_RECORD_TTL_MS = 30 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function generateNumericOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

function hashOtp(otp: string): string {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

function timingSafeCompareHash(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const sendOtpSchema = z.object({
  name: z.string().trim().min(1, "Full name is required").max(120),
  email: z.string().trim().email("Valid email address is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email("Valid email address is required"),
  otp: z.string().trim().regex(/^\d{6}$/, "OTP must be exactly 6 digits"),
});

const resendOtpSchema = z.object({
  email: z.string().trim().email("Valid email address is required"),
});

// --- POST /api/auth/send-otp ---
router.post(
  "/send-otp",
  otpSendLimiter,
  validate(sendOtpSchema),
  async (req: Request, res: Response) => {
    try {
      const settings = await PlatformSettings.findById("global")
        .select("allowRegistration")
        .lean();
      if (settings && settings.allowRegistration === false) {
        return sendError(
          res,
          "Public registration is currently disabled by administrator.",
          403,
        );
      }

      const normalizedEmail = String(req.body.email).trim().toLowerCase();
      const trimmedName = String(req.body.name).trim();
      const password = String(req.body.password);

      const existingUser = await User.findOne({
        email: normalizedEmail,
        deletedAt: null,
      }).lean();
      if (existingUser) {
        return sendError(res, "Email already registered", 409);
      }

      const existingOtp = await EmailOtp.findOne({ email: normalizedEmail });
      if (existingOtp) {
        const elapsed = Date.now() - existingOtp.lastSentAt.getTime();
        if (elapsed < OTP_COOLDOWN_MS) {
          const retryAfterSeconds = Math.ceil(
            (OTP_COOLDOWN_MS - elapsed) / 1000,
          );
          return res.status(429).json({
            success: false,
            message: `Please wait ${retryAfterSeconds}s before requesting a new code.`,
            retryAfterSeconds,
          });
        }
      }

      const otp = generateNumericOtp();
      const otpHash = hashOtp(otp);
      const passwordHash = await bcrypt.hash(password, 12);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
      const recordExpiresAt = new Date(now.getTime() + OTP_RECORD_TTL_MS);

      await EmailOtp.findOneAndUpdate(
        { email: normalizedEmail },
        {
          $set: {
            name: trimmedName,
            passwordHash,
            otpHash,
            attempts: 0,
            maxAttempts: OTP_MAX_ATTEMPTS,
            lastSentAt: now,
            expiresAt,
            recordExpiresAt,
          },
        },
        { upsert: true, returnDocument: "after" },
      );

      const delivery = await sendOtpEmail({
        to_email: normalizedEmail,
        otp_code: otp,
        user_name: trimmedName,
      });

      if (!delivery.ok) {
        await EmailOtp.deleteOne({ email: normalizedEmail }).catch(() => {});
        return sendError(
          res,
          delivery.error || "Failed to send verification email",
          502,
        );
      }

      return sendSuccess(
        res,
        {
          email: normalizedEmail,
          expiresInSeconds: 300,
          cooldownSeconds: 60,
        },
        "Verification code sent to your email",
      );
    } catch (error) {
      console.error("[POST /auth/send-otp]", error);
      return sendError(res, "Failed to send verification code");
    }
  },
);

// --- POST /api/auth/verify-otp ---
router.post(
  "/verify-otp",
  otpVerifyLimiter,
  validate(verifyOtpSchema),
  async (req: Request, res: Response) => {
    try {
      const normalizedEmail = String(req.body.email).trim().toLowerCase();
      const otp = String(req.body.otp).trim();

      const record = await EmailOtp.findOne({ email: normalizedEmail });
      if (!record) {
        return sendError(
          res,
          "No pending verification found. Please request a new code.",
          400,
        );
      }

      if (record.expiresAt.getTime() <= Date.now()) {
        return sendError(
          res,
          "Verification code has expired. Please click Resend code to get a new one.",
          400,
        );
      }

      if (record.attempts >= record.maxAttempts) {
        await EmailOtp.deleteOne({ _id: record._id }).catch(() => {});
        return sendError(
          res,
          "Too many incorrect attempts. Please request a new verification code.",
          429,
        );
      }

      const incomingHash = hashOtp(otp);
      if (!timingSafeCompareHash(incomingHash, record.otpHash)) {
        const nextAttempts = record.attempts + 1;
        if (nextAttempts >= record.maxAttempts) {
          await EmailOtp.deleteOne({ _id: record._id }).catch(() => {});
          return sendError(
            res,
            "Too many incorrect attempts. Please request a new verification code.",
            429,
          );
        }
        await EmailOtp.updateOne(
          { _id: record._id },
          { $set: { attempts: nextAttempts } },
        );
        const remaining = record.maxAttempts - nextAttempts;
        return sendError(
          res,
          `Invalid verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
          400,
        );
      }

      const existingUser = await User.findOne({
        email: normalizedEmail,
        deletedAt: null,
      }).lean();
      if (existingUser) {
        await EmailOtp.deleteOne({ _id: record._id }).catch(() => {});
        return sendError(res, "Email already registered", 409);
      }

      const user = await User.create({
        name: record.name,
        email: normalizedEmail,
        password: record.passwordHash,
        isActive: true,
        isEmailVerified: true,
      });

      await EmailOtp.deleteOne({ _id: record._id }).catch(() => {});

      const { token, refreshToken, sessionExpiresAt, serverTime } =
        await createAuthSession(user, req, res);

      return sendSuccess(
        res,
        {
          user: user.toJSON(),
          token,
          refreshToken,
          sessionExpiresAt,
          serverTime,
        },
        "Email verified and account created successfully",
        201,
      );
    } catch (error) {
      console.error("[POST /auth/verify-otp]", error);
      return sendError(res, "Failed to verify code");
    }
  },
);

// --- POST /api/auth/resend-otp ---
router.post(
  "/resend-otp",
  otpSendLimiter,
  validate(resendOtpSchema),
  async (req: Request, res: Response) => {
    try {
      const normalizedEmail = String(req.body.email).trim().toLowerCase();

      const existingUser = await User.findOne({
        email: normalizedEmail,
        deletedAt: null,
      }).lean();
      if (existingUser) {
        return sendError(res, "Email already registered", 409);
      }

      const record = await EmailOtp.findOne({ email: normalizedEmail });
      if (!record) {
        return sendError(
          res,
          "No pending verification found. Please register again.",
          404,
        );
      }

      const elapsed = Date.now() - record.lastSentAt.getTime();
      if (elapsed < OTP_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          success: false,
          message: `Please wait ${retryAfterSeconds}s before resending the code.`,
          retryAfterSeconds,
        });
      }

      const otp = generateNumericOtp();
      const otpHash = hashOtp(otp);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
      const recordExpiresAt = new Date(now.getTime() + OTP_RECORD_TTL_MS);

      await EmailOtp.updateOne(
        { _id: record._id },
        {
          $set: {
            otpHash,
            attempts: 0,
            lastSentAt: now,
            expiresAt,
            recordExpiresAt,
          },
        },
      );

      const delivery = await sendOtpEmail({
        to_email: normalizedEmail,
        otp_code: otp,
        user_name: record.name,
      });

      if (!delivery.ok) {
        return sendError(
          res,
          delivery.error || "Failed to resend verification email",
          502,
        );
      }

      return sendSuccess(
        res,
        {
          email: normalizedEmail,
          expiresInSeconds: 300,
          cooldownSeconds: 60,
        },
        "A new verification code has been sent to your email",
      );
    } catch (error) {
      console.error("[POST /auth/resend-otp]", error);
      return sendError(res, "Failed to resend verification code");
    }
  },
);

export default router;
