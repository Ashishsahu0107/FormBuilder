import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "@/config";
import { User } from "@/models/User.model";

export interface AuthRequest extends Request {
  user?: { id: string; email: string; role: string };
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
    const decoded = jwt.verify(token, config.jwtSecret) as {
      id: string;
      email: string;
      role: string;
      tokenVersion?: number;
    };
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
        message: "Session expired or revoked",
      });
      return;
    }
    req.user = { ...decoded, role: dbUser.role };
    next();
  } catch {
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
