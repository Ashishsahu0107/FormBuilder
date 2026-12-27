import { Router, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { User } from "@/models/User.model";
import { EmailOtp } from "@/models/EmailOtp.model";
import { PlatformSettings } from "@/models/PlatformSettings.model";
import { AuditLog } from "@/models/AuditLog.model";
import { validate } from "@/middleware/validate.middleware";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { sendSuccess, sendError } from "@/utils/response";
import { config } from "@/config";
import { sendEmail, sendOtpEmail } from "@/utils/email";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    success: false,
    message: "Too many authentication attempts, please try again later.",
  },
});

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

// --- Validation Schemas ---

const registerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// --- POST /api/auth/register ---
router.post(
  "/register",
  authLimiter,
  validate(registerSchema),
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

      const { name, email, password } = req.body;
      const existing = await User.findOne({ email });
      if (existing) {
        return sendError(res, "Email already registered", 409);
      }
      const hashed = await bcrypt.hash(password, 12);
      const user = await User.create({ name, email, password: hashed });

      const token = jwt.sign(
        {
          id: user.id,
          email: user.email,
          role: user.role,
          name: user.name,
          tokenVersion: user.tokenVersion ?? 0,
        },
        config.jwtSecret,
        { expiresIn: config.jwtExpiresIn as any },
      );

      // Convert to JSON and remove password
      const userJson = user.toJSON();

      return sendSuccess(
        res,
        { user: userJson, token },
        "Registered successfully",
        201,
      );
    } catch (error) {
      console.error("[POST /auth/register]", error);
      return sendError(res, "Registration failed");
    }
  },
);

// --- POST /api/auth/login ---
router.post(
  "/login",
  authLimiter,
  validate(loginSchema),
  async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email, deletedAt: null });
      if (!user || !(await bcrypt.compare(password, user.password || ""))) {
        return sendError(res, "Invalid credentials", 401);
      }
      if (user.isSuspended) {
        return sendError(res, "Account is suspended", 403);
      }
      if (!user.isActive) {
        return sendError(res, "Account is deactivated", 403);
      }
      user.lastLoginAt = new Date();
      await user.save();

      if (
        ["SUPER_ADMIN", "ADMIN", "SUPPORT_ADMIN", "FINANCE_ADMIN"].includes(
          user.role,
        )
      ) {
        AuditLog.create({
          userId: user.id,
          action: "ADMIN_LOGIN",
          resource: "AUTH",
          ipAddress: req.ip,
        }).catch(() => {});
      }
      const token = jwt.sign(
        {
          id: user.id,
          email: user.email,
          role: user.role,
          name: user.name,
          tokenVersion: user.tokenVersion ?? 0,
        },
        config.jwtSecret,
        { expiresIn: config.jwtExpiresIn as any },
      );

      const userJson = user.toJSON();

      return sendSuccess(res, { user: userJson, token });
    } catch (error) {
      console.error("[POST /auth/login]", error);
      return sendError(res, "Login failed");
    }
  },
);

// --- POST /api/auth/logout ---
router.post("/logout", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    await User.findByIdAndUpdate(req.user!.id, { $inc: { tokenVersion: 1 } });
    res.clearCookie("token");
    return sendSuccess(res, null, "Logged out successfully");
  } catch (error) {
    console.error("[POST /auth/logout]", error);
    return sendError(res, "Logout failed");
  }
});

// --- GET /api/auth/me ---
router.get("/me", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findById(req.user!.id);
    if (!user) return sendError(res, "User not found", 404);
    return sendSuccess(res, user.toJSON());
  } catch (error) {
    console.error("[GET /auth/me]", error);
    return sendError(res, "Failed to fetch user");
  }
});

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6, "OTP must be 6 digits"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

router.post(
  "/forgot-password",
  authLimiter,
  validate(forgotPasswordSchema),
  async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      const user = await User.findOne({ email });
      if (!user) {
        return sendSuccess(
          res,
          null,
          "If an account exists, a password reset link has been sent",
        );
      }

      const otp = crypto.randomInt(100000, 1000000).toString();
      const hashedOtp = crypto.createHash("sha256").update(otp).digest("hex");
      const resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

      await User.findByIdAndUpdate(user.id, {
        resetToken: hashedOtp,
        resetTokenExpiry,
      });

      const emailSent = await sendEmail(
        email,
        "Password Reset OTP",
        `Your OTP for password reset is: ${otp}. It is valid for 15 minutes.`,
      );

      if (!emailSent) {
        return sendError(res, "Failed to send OTP email", 500);
      }

      return sendSuccess(res, null, "OTP sent successfully to your email");
    } catch (error) {
      console.error("[POST /auth/forgot-password]", error);
      return sendError(res, "Failed to process forgot password request");
    }
  },
);

router.post(
  "/reset-password",
  authLimiter,
  validate(resetPasswordSchema),
  async (req: Request, res: Response) => {
    try {
      const { email, otp, password } = req.body;
      const hashedOtp = crypto.createHash("sha256").update(otp).digest("hex");
      const user = await User.findOne({
        email: email,
        resetToken: hashedOtp,
        resetTokenExpiry: { $gt: new Date() },
      });

      if (!user) {
        return sendError(res, "Invalid or expired OTP", 400);
      }

      const hashed = await bcrypt.hash(password, 12);
      await User.findByIdAndUpdate(user.id, {
        password: hashed,
        $inc: { tokenVersion: 1 },
        $unset: { resetToken: 1, resetTokenExpiry: 1 },
      });

      return sendSuccess(res, null, "Password has been reset successfully");
    } catch (error) {
      console.error("[POST /auth/reset-password]", error);
      return sendError(res, "Failed to reset password");
    }
  },
);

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
          const retryAfterSeconds = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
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

      // Invalidate OTP immediately after successful verification
      await EmailOtp.deleteOne({ _id: record._id }).catch(() => {});

      const token = jwt.sign(
        {
          id: user.id,
          email: user.email,
          role: user.role,
          name: user.name,
          tokenVersion: user.tokenVersion ?? 0,
        },
        config.jwtSecret,
        { expiresIn: config.jwtExpiresIn as any },
      );

      return sendSuccess(
        res,
        { user: user.toJSON(), token },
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
