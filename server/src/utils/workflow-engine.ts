import crypto from "crypto";
import {
  WorkflowAutomation,
  WorkflowExecution,
  type IWorkflowEdge,
  type IWorkflowNode,
  type IWorkflowStepLog,
  type WorkflowTriggerType,
} from "@/models/WorkflowAutomation.model";
import { Notification } from "@/models/Notification.model";
import { Submission } from "@/models/Submission.model";
import { Form } from "@/models/Form.model";
import { User } from "@/models/User.model";
import { sendEmail } from "@/utils/email";
import { validateWebhookUrl } from "@/utils/ssrf-guard";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function evaluateConditionRule(
  operator: string,
  actual: unknown,
  expected: unknown,
): boolean {
  const actualStr = String(actual ?? "");
  const expectedStr = String(expected ?? "");
  switch (operator) {
    case "equals":
      return actualStr === expectedStr;
    case "not_equals":
      return actualStr !== expectedStr;
    case "contains":
      return actualStr.toLowerCase().includes(expectedStr.toLowerCase());
    case "not_contains":
      return !actualStr.toLowerCase().includes(expectedStr.toLowerCase());
    case "greater_than":
      return Number(actual) > Number(expected);
    case "less_than":
      return Number(actual) < Number(expected);
    default:
      return true;
  }
}

export function evaluateConditionNode(
  node: IWorkflowNode,
  data: Record<string, unknown>,
): boolean {
  const rules: { fieldId?: string; operator?: string; value?: unknown }[] =
    Array.isArray(node.config?.rules)
      ? node.config.rules
      : node.config?.fieldId
        ? [
            {
              fieldId: node.config.fieldId,
              operator: node.config.operator || "equals",
              value: node.config.value,
            },
          ]
        : [];

  if (rules.length === 0) return true;

  const logicOp = node.config?.logicOperator === "OR" ? "OR" : "AND";
  const results = rules.map((r) =>
    evaluateConditionRule(
      r.operator || "equals",
      r.fieldId ? data[r.fieldId] : undefined,
      r.value,
    ),
  );

  return logicOp === "OR" ? results.some(Boolean) : results.every(Boolean);
}

function interpolateText(
  tpl: string,
  form: any,
  submission: any | null,
  sampleData?: Record<string, unknown>,
): string {
  const data = submission?.data || sampleData || {};
  let out = String(tpl || "")
    .replace(/\{\{formTitle\}\}/g, String(form?.title || "Form"))
    .replace(
      /\{\{referenceNumber\}\}/g,
      String(submission?.referenceNumber || "TEST-REF"),
    );

  out = out.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_m, key) => {
    const val = data[key];
    if (val === undefined || val === null) return "";
    return Array.isArray(val) ? val.join(", ") : String(val);
  });
  return out;
}

async function executeActionNode(
  node: IWorkflowNode,
  ctx: {
    form: any;
    submission: any | null;
    sampleData?: Record<string, unknown>;
    isTest: boolean;
  },
): Promise<string> {
  const actionType = node.config?.actionType as string;
  const { form, submission, sampleData, isTest } = ctx;
  const data = submission?.data || sampleData || {};

  switch (actionType) {
    case "send_email": {
      let to = String(node.config?.to || "").trim();
      if (node.config?.recipientType === "field" && node.config?.fieldId) {
        to = String(data[node.config.fieldId] || "").trim();
      } else if (node.config?.recipientType === "owner" && form?.createdBy) {
        const owner = await User.findById(form.createdBy).select("email").lean();
        if (owner?.email) to = owner.email;
      }
      if (!to) throw new Error("Recipient email is empty");

      const subject = interpolateText(
        node.config?.subject || "Workflow Notification: {{formTitle}}",
        form,
        submission,
        sampleData,
      );
      const body = interpolateText(
        node.config?.body || "Form {{formTitle}} triggered an automation.",
        form,
        submission,
        sampleData,
      );

      if (!isTest) {
        const sent = await sendEmail(to, subject, body);
        if (!sent) throw new Error("EmailJS delivery failed");
      }
      return `Email prepared for ${to}`;
    }

    case "create_notification": {
      const targetUserId = String(
        node.config?.userId || form?.createdBy || "",
      );
      const title = interpolateText(
        node.config?.title || "Workflow Alert: {{formTitle}}",
        form,
        submission,
        sampleData,
      );
      const message = interpolateText(
        node.config?.message || "Automation rule executed.",
        form,
        submission,
        sampleData,
      );
      if (!isTest && targetUserId) {
        await Notification.create({
          userId: targetUserId,
          title,
          message,
          type: "info",
          link: `/forms/${String(form?._id || form?.id)}/submissions`,
        });
      }
      return `In-app notification: ${title}`;
    }

    case "send_webhook":
    case "external_integration": {
      const url = String(node.config?.url || "").trim();
      if (!url) throw new Error("Webhook URL is required");
      const ssrf = await validateWebhookUrl(url);
      if (!ssrf.valid) {
        throw new Error(ssrf.reason || "Blocked by SSRF protection");
      }

      const payload = JSON.stringify({
        event: actionType,
        formId: String(form?._id || form?.id),
        formTitle: form?.title,
        submissionId: submission ? String(submission._id || submission.id) : undefined,
        referenceNumber: submission?.referenceNumber,
        data,
        timestamp: new Date().toISOString(),
      });

      if (!isTest) {
        const signature = crypto
          .createHmac("sha256", String(form?._id || "workflow"))
          .update(payload)
          .digest("hex");
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-FormBuilder-Signature": `sha256=${signature}`,
          },
          body: payload,
          signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} from ${url}`);
        }
      }
      return `Dispatched ${actionType} to ${url}`;
    }

    case "assign_submission": {
      const assigneeId = String(node.config?.assigneeId || "").trim();
      if (!assigneeId) throw new Error("Assignee user ID is required");
      if (!isTest && submission?._id) {
        await Submission.updateOne(
          { _id: submission._id },
          {
            $set: {
              "respondent.userId": assigneeId,
            },
          },
        );
        await Notification.create({
          userId: assigneeId,
          title: `Submission Assigned: ${form?.title || "Form"}`,
          message: `You were assigned submission ${submission.referenceNumber || ""}`,
          type: "info",
          link: `/forms/${String(form?._id || form?.id)}/submissions/${String(submission._id)}`,
        });
      }
      return `Assigned to team member ${assigneeId}`;
    }

    case "start_approval": {
      if (!isTest && form?._id) {
        await Form.updateOne(
          { _id: form._id },
          { $set: { status: "UNDER_REVIEW" } },
        );
        if (form.createdBy) {
          await Notification.create({
            userId: String(form.createdBy),
            title: "Approval Workflow Started",
            message: `Approval workflow initiated for "${form.title}"`,
            type: "warning",
            link: `/forms/${String(form._id)}/builder`,
          });
        }
      }
      return "Approval workflow initiated";
    }

    case "send_reminder": {
      const targetUserId = String(node.config?.userId || form?.createdBy || "");
      const message = interpolateText(
        node.config?.message || "Reminder for form {{formTitle}}",
        form,
        submission,
        sampleData,
      );
      if (!isTest && targetUserId) {
        await Notification.create({
          userId: targetUserId,
          title: `Reminder: ${form?.title || "Form"}`,
          message,
          type: "warning",
        });
      }
      return `Reminder sent: ${message}`;
    }

    case "update_submission_status": {
      const nextStatus = node.config?.status;
      if (
        !["pending", "reviewed", "approved", "rejected"].includes(nextStatus)
      ) {
        throw new Error("Invalid target submission status");
      }
      if (!isTest && submission?._id) {
        await Submission.updateOne(
          { _id: submission._id },
          { $set: { status: nextStatus } },
        );
      }
      return `Submission status updated to ${nextStatus}`;
    }

    default:
      throw new Error(`Unsupported action type: ${actionType || "unknown"}`);
  }
}

export async function runWorkflowGraph(
  workflow: any,
  ctx: {
    form: any;
    submission: any | null;
    sampleData?: Record<string, unknown>;
    isTest: boolean;
  },
): Promise<{ stepLogs: IWorkflowStepLog[]; failedError?: string }> {
  const nodes: IWorkflowNode[] = Array.isArray(workflow.nodes)
    ? workflow.nodes
    : [];
  const edges: IWorkflowEdge[] = Array.isArray(workflow.edges)
    ? workflow.edges
    : [];

  const nodeMap = new Map<string, IWorkflowNode>(nodes.map((n) => [n.id, n]));
  const triggerNode = nodes.find((n) => n.kind === "trigger") || nodes[0];
  if (!triggerNode) {
    return { stepLogs: [], failedError: "Workflow has no trigger node" };
  }

  const data = ctx.submission?.data || ctx.sampleData || {};
  const stepLogs: IWorkflowStepLog[] = [];
  const visited = new Set<string>();
  const queue: string[] = [triggerNode.id];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    const node = nodeMap.get(currentId);
    if (!node) continue;

    const t0 = Date.now();
    if (node.kind === "trigger") {
      stepLogs.push({
        nodeId: node.id,
        kind: "trigger",
        label: node.label || workflow.triggerType,
        status: "success",
        message: `Triggered (${workflow.triggerType})`,
        durationMs: Date.now() - t0,
        timestamp: new Date(),
      });
      const nextEdges = edges.filter((e) => e.source === node.id);
      for (const e of nextEdges) queue.push(e.target);
    } else if (node.kind === "condition") {
      const matched = evaluateConditionNode(node, data);
      stepLogs.push({
        nodeId: node.id,
        kind: "condition",
        label: node.label || "Condition",
        status: "success",
        message: `Evaluated to ${matched ? "TRUE" : "FALSE"}`,
        durationMs: Date.now() - t0,
        timestamp: new Date(),
      });
      const matchingEdges = edges.filter(
        (e) =>
          e.source === node.id &&
          (e.branch === (matched ? "true" : "false") ||
            (!e.branch && matched) ||
            (e.branch === "default" && matched)),
      );
      for (const e of matchingEdges) queue.push(e.target);
    } else if (node.kind === "action") {
      try {
        const msg = await executeActionNode(node, ctx);
        stepLogs.push({
          nodeId: node.id,
          kind: "action",
          label: node.label || node.config?.actionType || "Action",
          status: "success",
          message: msg,
          durationMs: Date.now() - t0,
          timestamp: new Date(),
        });
        const nextEdges = edges.filter((e) => e.source === node.id);
        for (const e of nextEdges) queue.push(e.target);
      } catch (err: any) {
        const errMsg = err?.message || "Action failed";
        stepLogs.push({
          nodeId: node.id,
          kind: "action",
          label: node.label || node.config?.actionType || "Action",
          status: "failed",
          message: errMsg,
          durationMs: Date.now() - t0,
          timestamp: new Date(),
        });
        return { stepLogs, failedError: errMsg };
      }
    }
  }

  return { stepLogs };
}

async function processExecutionWithBackoff(
  executionId: string,
  workflow: any,
  ctx: { form: any; submission: any | null },
) {
  const delays =
    process.env.NODE_ENV === "test" ? [0, 50, 100] : [0, 1500, 5000];
  let lastError = "";
  let latestLogs: IWorkflowStepLog[] = [];

  for (let i = 0; i < delays.length; i++) {
    if (delays[i] > 0) await sleep(delays[i]);
    const attempt = i + 1;

    await WorkflowExecution.updateOne(
      { _id: executionId },
      {
        $set: {
          status: "running",
          attempts: attempt,
          startedAt: new Date(),
        },
      },
    );

    const res = await runWorkflowGraph(workflow, {
      ...ctx,
      isTest: false,
    });
    latestLogs = res.stepLogs;

    if (!res.failedError) {
      await WorkflowExecution.updateOne(
        { _id: executionId },
        {
          $set: {
            status: "success",
            stepLogs: latestLogs,
            completedAt: new Date(),
          },
          $unset: { error: "" },
        },
      );
      await WorkflowAutomation.updateOne(
        { _id: workflow._id || workflow.id },
        { $inc: { runCount: 1 }, $set: { lastRunAt: new Date() } },
      );
      return;
    }

    lastError = res.failedError;
  }

  await WorkflowExecution.updateOne(
    { _id: executionId },
    {
      $set: {
        status: "failed",
        stepLogs: latestLogs,
        error: lastError,
        completedAt: new Date(),
      },
    },
  );
}

export async function enqueueWorkflowTrigger(params: {
  form: any;
  submission?: any | null;
  triggerType: WorkflowTriggerType;
  idempotencyKey: string;
}): Promise<void> {
  const { form, submission = null, triggerType, idempotencyKey } = params;
  const formId = String(form._id || form.id);

  const workflows = await WorkflowAutomation.find({
    formId,
    enabled: true,
    triggerType,
  }).lean();

  for (const wf of workflows) {
    try {
      const execution = await WorkflowExecution.create({
        workflowId: String(wf._id),
        workflowName: wf.name,
        formId,
        workspaceId: form.workspaceId || "default",
        submissionId: submission ? String(submission._id || submission.id) : undefined,
        triggerType,
        idempotencyKey,
        status: "pending",
        attempts: 0,
        maxAttempts: 3,
        isTest: false,
      });

      setImmediate(() => {
        processExecutionWithBackoff(String(execution._id), wf, {
          form,
          submission,
        }).catch(() => {});
      });
    } catch (err: any) {
      // E11000 duplicate key on (workflowId, idempotencyKey) -> skip duplicate
      if (err?.code !== 11000) {
        console.error("[WorkflowEngine] Failed to enqueue:", err);
      }
    }
  }
}
