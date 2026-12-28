import { Form } from "@/models/Form.model";
import { FormSchedule } from "@/models/FormSchedule.model";
import { WorkflowAutomation } from "@/models/WorkflowAutomation.model";
import { dispatchFormLifecycleWebhook } from "@/utils/automation-dispatcher";
import { enqueueWorkflowTrigger } from "@/utils/workflow-engine";

let timer: NodeJS.Timeout | null = null;
let isRunning = false;

export async function processDueSchedules(): Promise<{
  opened: number;
  closed: number;
  expired: number;
}> {
  if (isRunning) return { opened: 0, closed: 0, expired: 0 };
  isRunning = true;
  let opened = 0;
  let closed = 0;
  let expired = 0;

  try {
    const now = new Date();

    // 1. Atomic open jobs (upcoming -> active)
    while (true) {
      const job = await FormSchedule.findOneAndUpdate(
        {
          status: "upcoming",
          openAt: { $lte: now },
          openExecutedAt: { $exists: false },
        },
        {
          $set: {
            openExecutedAt: now,
            status: "active",
          },
          $push: {
            executionLogs: {
              action: "open",
              executedAt: now,
              status: "success",
              message: "Form automatically opened by scheduler",
            },
          },
        },
        { returnDocument: "after" },
      );

      if (!job) break;

      const form = await Form.findOneAndUpdate(
        { _id: job.formId, deletedAt: null },
        { $set: { status: "ACTIVE", isPaused: false, publishedAt: now } },
        { returnDocument: "after" },
      );

      if (form) {
        opened += 1;
        dispatchFormLifecycleWebhook(form, "form.scheduled.opened", {
          scheduleId: String(job._id),
          openAt: job.openAt,
        });
      }

      // If no closeAt, mark completed right away
      if (!job.closeAt) {
        await FormSchedule.updateOne(
          { _id: job._id },
          { $set: { status: "completed" } },
        );
      }
    }

    // 2. Atomic close jobs (upcoming/active -> completed)
    while (true) {
      const job = await FormSchedule.findOneAndUpdate(
        {
          status: { $in: ["upcoming", "active"] },
          closeAt: { $lte: now },
          closeExecutedAt: { $exists: false },
        },
        {
          $set: {
            closeExecutedAt: now,
            status: "completed",
          },
          $push: {
            executionLogs: {
              action: "close",
              executedAt: now,
              status: "success",
              message: "Form automatically closed by scheduler",
            },
          },
        },
        { returnDocument: "after" },
      );

      if (!job) break;

      const form = await Form.findOneAndUpdate(
        { _id: job.formId, deletedAt: null },
        { $set: { status: "DEACTIVATED", isPaused: true } },
        { returnDocument: "after" },
      );

      if (form) {
        closed += 1;
        dispatchFormLifecycleWebhook(form, "form.scheduled.closed", {
          scheduleId: String(job._id),
          closeAt: job.closeAt,
        });
      }
    }

    // 3. Atomic expiry transition for forms whose expiresAt has passed
    const expiredForms = await Form.find({
      deletedAt: null,
      status: "ACTIVE",
      $or: [
        { expiresAt: { $lte: now } },
        { "expirySettings.expiresAt": { $lte: now }, "expirySettings.mode": { $ne: "never" } },
      ],
    });

    for (const form of expiredForms) {
      const updated = await Form.findOneAndUpdate(
        { _id: form._id, status: "ACTIVE" },
        { $set: { status: "DEACTIVATED" } },
        { returnDocument: "after" },
      );
      if (updated) {
        expired += 1;
        dispatchFormLifecycleWebhook(updated, "form.expired", {
          expiredAt: updated.expirySettings?.expiresAt || updated.expiresAt,
        });
        enqueueWorkflowTrigger({
          form: updated,
          triggerType: "form_expired",
          idempotencyKey: `expired_${String(updated._id)}_${now.toISOString().slice(0, 13)}`,
        }).catch(() => {});
      }
    }

    // 4. Execute scheduled_datetime workflows
    const dueWorkflows = await WorkflowAutomation.find({
      enabled: true,
      triggerType: "scheduled_datetime",
      scheduledAt: { $lte: now },
      lastScheduledRunAt: { $exists: false },
    }).lean();
    for (const wf of dueWorkflows) {
      const form = await Form.findOne({ _id: wf.formId, deletedAt: null }).lean();
      if (!form) continue;
      await WorkflowAutomation.updateOne(
        { _id: wf._id },
        { $set: { lastScheduledRunAt: now } },
      );
      enqueueWorkflowTrigger({
        form,
        triggerType: "scheduled_datetime",
        idempotencyKey: `scheduled_${String(wf._id)}_${now.toISOString().slice(0, 16)}`,
      }).catch(() => {});
    }
  } catch (err) {
    console.error("[Scheduler Worker Error]", err);
  } finally {
    isRunning = false;
  }

  return { opened, closed, expired };
}

export function startSchedulerWorker(intervalMs = 15000) {
  if (timer) return;
  processDueSchedules().catch(() => {});
  timer = setInterval(() => {
    processDueSchedules().catch(() => {});
  }, intervalMs);
}

export function stopSchedulerWorker() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
