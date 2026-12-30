import { AuditLog } from "@/models/AuditLog.model";
import { Notification } from "@/models/Notification.model";
import { User } from "@/models/User.model";

export async function logWorkflowAction(
  formId: string,
  action: string,
  userId: string,
  details?: string,
) {
  await AuditLog.create({
    resourceId: formId,
    resource: "FORM",
    action,
    userId,
    details: details ? { message: details } : undefined,
  });
}

export async function notifyApprovalStakeholders(params: {
  formId: string;
  formTitle: string;
  ownerId: string;
  actorId: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  notifyReviewers?: boolean;
  notifyOwner?: boolean;
}) {
  const link = `/forms/${params.formId}/builder`;
  const recipients = new Set<string>();

  if (params.notifyOwner && params.ownerId && params.ownerId !== params.actorId) {
    recipients.add(params.ownerId);
  }

  if (params.notifyReviewers) {
    const reviewers = await User.find({
      role: { $in: ["SUPER_ADMIN", "ADMIN", "APPROVER"] },
      isActive: true,
      isSuspended: false,
      deletedAt: null,
    })
      .select("_id")
      .lean();
    for (const r of reviewers) {
      const rid = String(r._id);
      if (rid !== params.actorId) {
        recipients.add(rid);
      }
    }
  }

  if (recipients.size === 0) return;

  await Notification.insertMany(
    Array.from(recipients).map((userId) => ({
      userId,
      title: params.title,
      message: params.message,
      type: params.type,
      link,
    })),
  );
}
