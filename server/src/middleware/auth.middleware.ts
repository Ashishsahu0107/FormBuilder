import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "@/config";
import { User } from "@/models/User.model";
import { Session } from "@/models/Session.model";
import {
  getEffectiveSessionMaxAgeMs,
  revokeSessionById,
  SESSION_EXPIRED_MESSAGE,
} from "@/utils/session";

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    sid?: string;
    sessionExpiresAt?: string;
  };
}

interface DecodedJwtPayload {
  id: string;
  email: string;
  role: string;
  tokenVersion?: number;
  sid?: string;
  sessionExpiresAt?: number;
  iat?: number;
  exp?: number;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = req.headers.authorization?.split(" ")[1] || req.cookies?.token;

  if (!token) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as DecodedJwtPayload;

    // Enforce hard 24-hour session expiration on every protected request
    let sessionExpiresAtIso: string | undefined;
    if (decoded.sid) {
      const session = await Session.findById(decoded.sid)
        .select("expiresAt revokedAt userId")
        .lean();

      if (!session || session.revokedAt || session.userId !== decoded.id) {
        res.status(401).json({
          success: false,
          code: "SESSION_EXPIRED",
          message: SESSION_EXPIRED_MESSAGE,
        });
        return;
      }

      if (new Date(session.expiresAt).getTime() <= Date.now()) {
        revokeSessionById(decoded.sid, "expired").catch(() => {});
        res.status(401).json({
          success: false,
          code: "SESSION_EXPIRED",
          message: SESSION_EXPIRED_MESSAGE,
        });
        return;
      }

      sessionExpiresAtIso = new Date(session.expiresAt).toISOString();
    } else if (decoded.iat) {
      const maxAgeMs = getEffectiveSessionMaxAgeMs();
      const hardExpiry = decoded.iat * 1000 + maxAgeMs;
      if (Date.now() >= hardExpiry) {
        res.status(401).json({
          success: false,
          code: "SESSION_EXPIRED",
          message: SESSION_EXPIRED_MESSAGE,
        });
        return;
      }
      sessionExpiresAtIso = new Date(hardExpiry).toISOString();
    }

    const dbUser = await User.findById(decoded.id)
      .select("isSuspended isActive deletedAt role tokenVersion")
      .lean();
    if (!dbUser || dbUser.isSuspended || dbUser.deletedAt || !dbUser.isActive) {
      res.status(403).json({
        success: false,
        message: "Account is suspended or deactivated",
      });
      return;
    }
    if (
      decoded.tokenVersion !== undefined &&
      decoded.tokenVersion !== (dbUser.tokenVersion ?? 0)
    ) {
      res.status(401).json({
        success: false,
        code: "SESSION_EXPIRED",
        message: SESSION_EXPIRED_MESSAGE,
      });
      return;
    }
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: dbUser.role,
      sid: decoded.sid,
      sessionExpiresAt: sessionExpiresAtIso,
    };
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      const unverified = jwt.decode(token) as DecodedJwtPayload | null;
      if (
        unverified?.sessionExpiresAt &&
        unverified.sessionExpiresAt <= Date.now()
      ) {
        res.status(401).json({
          success: false,
          code: "SESSION_EXPIRED",
          message: SESSION_EXPIRED_MESSAGE,
        });
        return;
      }
      res.status(401).json({
        success: false,
        code: "TOKEN_EXPIRED",
        message: "Access token expired",
      });
      return;
    }
    res
      .status(401)
      .json({ success: false, message: "Invalid or expired token" });
  }
};

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: "Forbidden: insufficient permissions",
      });
      return;
    }
    next();
  };
};
