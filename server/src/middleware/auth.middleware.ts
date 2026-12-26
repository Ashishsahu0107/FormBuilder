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
    };
    const dbUser = await User.findById(decoded.id)
      .select("isSuspended isActive deletedAt role")
      .lean();
    if (dbUser && (dbUser.isSuspended || dbUser.deletedAt || !dbUser.isActive)) {
      res.status(403).json({
        success: false,
        message: "Account is suspended or deactivated",
      });
      return;
    }
    req.user = dbUser ? { ...decoded, role: dbUser.role } : decoded;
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
        message: `Forbidden: role=${req.user?.role} expected=${roles.join(",")}`,
      });
      return;
    }
    next();
  };
};
