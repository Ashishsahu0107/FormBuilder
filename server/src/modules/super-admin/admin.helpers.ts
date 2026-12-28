import type { AuthRequest } from "@/middleware/auth.middleware";
import { AuditLog } from "@/models/AuditLog.model";

export async function logAdminAction(
  req: AuthRequest,
  action: string,
  resource: string,
  resourceId?: string,
  details?: Record<string, unknown>,
) {
  await AuditLog.create({
    userId: req.user!.id,
    action,
    resource,
    resourceId,
    details,
    ipAddress: req.ip,
  });
}
