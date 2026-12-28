import { Router, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { User } from "@/models/User.model";
import { Session } from "@/models/Session.model";
import { PlatformSettings } from "@/models/PlatformSettings.model";
import { AuditLog } from "@/models/AuditLog.model";
import { validate } from "@/middleware/validate.middleware";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { sendSuccess, sendError } from "@/utils/response";
import { sendEmail } from "@/utils/email";
import { recordAuditEvent } from "@/utils/audit-logger";
import otpRoutes from "./auth.otp.routes";
import {
  clearSessionCookies,
  createAuthSession,
  generateRefreshToken,
  hashRefreshToken,
  revokeAllUserSessions,
  revokeSessionById,
  SESSION_EXPIRED_MESSAGE,
  setSessionCookies,
  signCappedAccessToken,
} from "@/utils/session";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    success: false,
    message: "Too many authentication attempts, please try again later.",
  },
});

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

      const { token, refreshToken, sessionExpiresAt, serverTime } =
        await createAuthSession(user, req, res);

      // Convert to JSON and remove password
      const userJson = user.toJSON();

      recordAuditEvent({
        userId: user.id,
        actorEmail: user.email,
        module: "auth",
        action: "USER_REGISTERED",
        resource: "User",
        resourceId: user.id,
        description: `User account registered (${user.email})`,
        req,
      }).catch(() => {});

      return sendSuccess(
        res,
        { user: userJson, token, refreshToken, sessionExpiresAt, serverTime },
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
        recordAuditEvent({
          userId: user?.id,
          actorEmail: typeof email === "string" ? email : undefined,
          module: "auth",
          action: "LOGIN_FAILED",
          resource: "AUTH",
          description: `Failed login attempt for ${typeof email === "string" ? email : "unknown"}`,
          status: "failure",
          severity: "warning",
          req,
        }).catch(() => {});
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
      const { token, refreshToken, sessionExpiresAt, serverTime } =
        await createAuthSession(user, req, res);

      recordAuditEvent({
        userId: user.id,
        actorEmail: user.email,
        module: "auth",
        action: "LOGIN_SUCCESS",
        resource: "AUTH",
        resourceId: user.id,
        description: `User ${user.email} signed in`,
        req,
      }).catch(() => {});

      const userJson = user.toJSON();

      return sendSuccess(res, {
        user: userJson,
        token,
        refreshToken,
        sessionExpiresAt,
        serverTime,
      });
    } catch (error) {
      console.error("[POST /auth/login]", error);
      return sendError(res, "Login failed");
    }
  },
);

// --- POST /api/auth/refresh ---
router.post("/refresh", async (req: Request, res: Response) => {
  try {
    const rawRefreshToken =
      (typeof req.body?.refreshToken === "string" && req.body.refreshToken) ||
      req.cookies?.refreshToken;

    if (!rawRefreshToken) {
      clearSessionCookies(res);
      return res.status(401).json({
        success: false,
        code: "SESSION_EXPIRED",
        message: SESSION_EXPIRED_MESSAGE,
      });
    }

    const tokenHash = hashRefreshToken(rawRefreshToken);
    const session = await Session.findOne({ refreshTokenHash: tokenHash });

    if (!session || session.revokedAt) {
      clearSessionCookies(res);
      return res.status(401).json({
        success: false,
        code: "SESSION_EXPIRED",
        message: SESSION_EXPIRED_MESSAGE,
      });
    }

    // Hard 24-hour cap from original loginAt — refresh NEVER extends expiresAt
    if (session.expiresAt.getTime() <= Date.now()) {
      await revokeSessionById(session._id, "expired").catch(() => {});
      clearSessionCookies(res);
      return res.status(401).json({
        success: false,
        code: "SESSION_EXPIRED",
        message: SESSION_EXPIRED_MESSAGE,
      });
    }

    const user = await User.findById(session.userId);
    if (!user || user.isSuspended || user.deletedAt || !user.isActive) {
      await revokeSessionById(session._id, "user_inactive").catch(() => {});
      clearSessionCookies(res);
      return res.status(403).json({
        success: false,
        message: "Account is suspended or deactivated",
      });
    }

    // Rotate refresh token while keeping original loginAt & expiresAt untouched
    const newRefreshToken = generateRefreshToken();
    const newRefreshTokenHash = hashRefreshToken(newRefreshToken);
    await Session.updateOne(
      { _id: session._id },
      {
        $set: {
          refreshTokenHash: newRefreshTokenHash,
          lastRefreshedAt: new Date(),
        },
      },
    );

    const token = signCappedAccessToken(user, session._id, session.expiresAt);
    setSessionCookies(res, token, newRefreshToken, session.expiresAt);

    return sendSuccess(res, {
      user: user.toJSON(),
      token,
      refreshToken: newRefreshToken,
      sessionExpiresAt: session.expiresAt.toISOString(),
      serverTime: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[POST /auth/refresh]", error);
    return sendError(res, "Failed to refresh session", 500);
  }
});

// --- POST /api/auth/logout ---
router.post("/logout", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (req.user?.sid) {
      await revokeSessionById(req.user.sid, "logout");
    }
    const rawRefreshToken =
      (typeof req.body?.refreshToken === "string" && req.body.refreshToken) ||
      req.cookies?.refreshToken;
    if (rawRefreshToken) {
      await Session.updateOne(
        { refreshTokenHash: hashRefreshToken(rawRefreshToken), revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: "logout" } },
      );
    }
    await User.findByIdAndUpdate(req.user!.id, { $inc: { tokenVersion: 1 } });
    recordAuditEvent({
      userId: req.user!.id,
      actorEmail: req.user!.email,
      module: "auth",
      action: "LOGOUT",
      resource: "AUTH",
      resourceId: req.user!.id,
      description: `User ${req.user!.email} logged out and revoked active tokens`,
      req,
    }).catch(() => {});
    clearSessionCookies(res);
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
    return sendSuccess(res, {
      ...user.toJSON(),
      sessionExpiresAt: req.user?.sessionExpiresAt,
      serverTime: new Date().toISOString(),
    });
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
      await revokeAllUserSessions(user.id, "password_reset");

      return sendSuccess(res, null, "Password has been reset successfully");
    } catch (error) {
      console.error("[POST /auth/reset-password]", error);
      return sendError(res, "Failed to reset password");
    }
  },
);

router.use(otpRoutes);

export default router;
