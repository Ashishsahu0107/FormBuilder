import { Subscription } from "@/models/Subscription.model";
import { Plan } from "@/models/Plan.model";
import { Form } from "@/models/Form.model";
import { Submission } from "@/models/Submission.model";

export async function getUserActivePlan(userId: string) {
  const sub = await Subscription.findOne({
    userId,
    status: { $in: ["active", "trialing"] },
  })
    .sort({ createdAt: -1 })
    .lean();

  if (!sub) return null;
  const plan = await Plan.findById(sub.planId).lean();
  return plan;
}

export async function enforceFormLimit(
  userId: string,
): Promise<{ allowed: boolean; message?: string }> {
  const plan = await getUserActivePlan(userId);
  if (!plan || !plan.limits || plan.limits.maxForms < 0) {
    return { allowed: true };
  }
  const currentCount = await Form.countDocuments({
    createdBy: userId,
    deletedAt: null,
  });
  if (currentCount >= plan.limits.maxForms) {
    return {
      allowed: false,
      message: `Plan limit reached: your ${plan.name} plan allows up to ${plan.limits.maxForms} forms.`,
    };
  }
  return { allowed: true };
}

export async function enforceSubmissionPlanLimit(
  ownerUserId: string,
): Promise<{ allowed: boolean; message?: string }> {
  const plan = await getUserActivePlan(ownerUserId);
  if (!plan || !plan.limits || plan.limits.maxSubmissions < 0) {
    return { allowed: true };
  }
  const ownerForms = await Form.find({ createdBy: ownerUserId, deletedAt: null })
    .select("_id")
    .lean();
  const formIds = ownerForms.map((f) => String(f._id));
  if (formIds.length === 0) return { allowed: true };

  const totalSubs = await Submission.countDocuments({
    formId: { $in: formIds },
  });
  if (totalSubs >= plan.limits.maxSubmissions) {
    return {
      allowed: false,
      message: "This form's owner has reached their plan submission limit.",
    };
  }
  return { allowed: true };
}
