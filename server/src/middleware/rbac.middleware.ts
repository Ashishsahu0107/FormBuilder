import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth.middleware";

export type Permission =
  | "admin:overview"
  | "users:read"
  | "users:manage"
  | "workspaces:read"
  | "workspaces:manage"
  | "forms:read"
  | "forms:manage"
  | "plans:read"
  | "plans:manage"
  | "subscriptions:read"
  | "subscriptions:manage"
  | "payments:read"
  | "payments:refund"
  | "revenue:read"
  | "templates:manage"
  | "support:manage"
  | "announcements:send"
  | "audit:read"
  | "settings:read"
  | "settings:manage";

const ROLE_PERMISSIONS: Record<string, Permission[] | "*"> = {
  SUPER_ADMIN: "*",
  ADMIN: [
    "admin:overview",
    "users:read",
    "users:manage",
    "workspaces:read",
    "workspaces:manage",
    "forms:read",
    "forms:manage",
    "plans:read",
    "subscriptions:read",
    "templates:manage",
    "support:manage",
    "announcements:send",
    "audit:read",
    "settings:read",
  ],
  SUPPORT_ADMIN: [
    "admin:overview",
    "users:read",
    "workspaces:read",
    "forms:read",
    "support:manage",
  ],
  FINANCE_ADMIN: [
    "admin:overview",
    "plans:read",
    "subscriptions:read",
    "subscriptions:manage",
    "payments:read",
    "payments:refund",
    "revenue:read",
  ],
  FORM_BUILDER: [],
  APPROVER: [],
  VIEWER: [],
  USER: [],
};

export function hasPermission(role: string | undefined, perm: Permission): boolean {
  if (!role) return false;
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  if (perms === "*") return true;
  return perms.includes(perm);
}

export const requirePermission = (perm: Permission) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !hasPermission(req.user.role, perm)) {
      res.status(403).json({
        success: false,
        message: `Forbidden: missing permission '${perm}'`,
      });
      return;
    }
    next();
  };
};
