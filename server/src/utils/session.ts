import crypto from "crypto";
import jwt from "jsonwebtoken";
import type { Request, Response } from "express";
import { config } from "@/config";
import { Session, type ISession } from "@/models/Session.model";
import type { IUser } from "@/models/User.model";

export const SESSION_EXPIRED_MESSAGE =
  "Your session has expired. Please login again.";

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString("hex");
}

export function getEffectiveSessionMaxAgeMs(): number {
  const envMs = process.env.SESSION_MAX_AGE_MS
    ? parseInt(process.env.SESSION_MAX_AGE_MS, 10)
    : NaN;
  if (Number.isFinite(envMs) && envMs > 0) {
    return envMs;
  }
  const envHours = process.env.SESSION_DURATION_HOURS
    ? parseFloat(process.env.SESSION_DURATION_HOURS)
    : NaN;
  if (Number.isFinite(envHours) && envHours > 0) {
    return Math.max(1000, Math.floor(envHours * 60 * 60 * 1000));
  }
  return config.sessionMaxAgeMs;
}

export function signCappedAccessToken(
  user:
    | (Pick<IUser, "_id" | "email" | "role" | "name" | "tokenVersion"> & {
        id?: string;
      })
    | {
        _id?: string;
        id?: string;
        email: string;
        role: string;
        name: string;
        tokenVersion?: number;
      },
  sessionId: string,
  sessionExpiresAt: Date,
): string {
  const nowMs = Date.now();
  const remainingSeconds = Math.max(
    1,
    Math.floor((sessionExpiresAt.getTime() - nowMs) / 1000),
  );
  const ttlSeconds = Math.min(config.accessTokenTtlSeconds, remainingSeconds);
  const userId = (user as { id?: string; _id?: string }).id || (user as { _id?: string })._id || "";

  return jwt.sign(
    {
      id: userId,
      email: user.email,
      role: user.role,
      name: user.name,
      tokenVersion: user.tokenVersion ?? 0,
      sid: sessionId,
      sessionExpiresAt: sessionExpiresAt.getTime(),
    },
    config.jwtSecret,
    { expiresIn: ttlSeconds },
  );
}

export function setSessionCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  sessionExpiresAt: Date,
): void {
  const remainingMs = Math.max(0, sessionExpiresAt.getTime() - Date.now());
  const isProd = config.nodeEnv === "production";
  res.cookie("token", accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: remainingMs,
    path: "/",
  });
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: remainingMs,
    path: "/api/auth",
  });
}

export function clearSessionCookies(res: Response): void {
  const isProd = config.nodeEnv === "production";
  res.clearCookie("token", {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  });
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/api/auth",
  });
}

export async function createAuthSession(
  user: IUser & { id?: string },
  req: Request,
  res?: Response,
): Promise<{
  session: ISession;
  token: string;
  refreshToken: string;
  sessionExpiresAt: string;
  serverTime: string;
}> {
  const now = new Date();
  const maxAgeMs = getEffectiveSessionMaxAgeMs();
  const expiresAt = new Date(now.getTime() + maxAgeMs);
  const refreshToken = generateRefreshToken();
  const refreshTokenHash = hashRefreshToken(refreshToken);

  const session = await Session.create({
    userId: user.id || user._id,
    refreshTokenHash,
    loginAt: now,
    expiresAt,
    ipAddress: req.ip,
    userAgent: req.get("user-agent") || undefined,
  });

  const token = signCappedAccessToken(user, session._id, expiresAt);
  if (res) {
    setSessionCookies(res, token, refreshToken, expiresAt);
  }

  return {
    session,
    token,
    refreshToken,
    sessionExpiresAt: expiresAt.toISOString(),
    serverTime: now.toISOString(),
  };
}

export async function revokeSessionById(
  sessionId: string,
  reason: string,
): Promise<void> {
  await Session.updateOne(
    { _id: sessionId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } },
  );
}

export async function revokeAllUserSessions(
  userId: string,
  reason: string,
): Promise<void> {
  await Session.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } },
  );
}
