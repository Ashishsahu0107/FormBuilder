import { Router, Response } from "express";
import crypto from "crypto";
import { z } from "zod";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { Form } from "@/models/Form.model";
import {
  WorkflowAutomation,
  WorkflowExecution,
} from "@/models/WorkflowAutomation.model";
import { runWorkflowGraph } from "@/utils/workflow-engine";
import { validateWebhookUrl } from "@/utils/ssrf-guard";
import { sendSuccess, sendError } from "@/utils/response";

const router = Router({ mergeParams: true });

async function verifyFormOwner(formId: string, userId: string, role: string) {
  const form = await Form.findOne({ _id: formId, deletedAt: null });
  if (!form) return null;
  if (
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    form.createdBy.toString() === userId
  ) {
    return form;
  }
  return null;
}

const workflowNodeSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["trigger", "condition", "action"]),
  label: z.string().min(1).max(120),
  position: z.object({ x: z.number(), y: z.number() }).default({ x: 80, y: 80 }),
  config: z.record(z.string(), z.any()).default({}),
});

const workflowEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  branch: z.enum(["default", "true", "false"]).optional(),
});

const workflowCreateSchema = z.object({
  name: z.string().trim().min(1, "Workflow name is required").max(140),
  description: z.string().trim().max(500).optional(),
  enabled: z.boolean().default(false),
  triggerType: z.enum([
    "form_submitted",
    "form_updated",
    "form_approved",
    "form_rejected",
    "form_expired",
    "approval_pending",
    "scheduled_datetime",
  ]),
  scheduledAt: z.string().nullable().optional(),
  nodes: z.array(workflowNodeSchema).default([]),
  edges: z.array(workflowEdgeSchema).default([]),
});

const workflowUpdateSchema = z.object({
  name: z.string().trim().min(1).max(140).optional(),
  description: z.string().trim().max(500).optional(),
  enabled: z.boolean().optional(),
  triggerType: z
    .enum([
      "form_submitted",
      "form_updated",
      "form_approved",
      "form_rejected",
      "form_expired",
      "approval_pending",
      "scheduled_datetime",
    ])
    .optional(),
  scheduledAt: z.string().nullable().optional(),
  nodes: z.array(workflowNodeSchema).optional(),
  edges: z.array(workflowEdgeSchema).optional(),
});

async function validateWorkflowNodeUrls(
  nodes: z.infer<typeof workflowNodeSchema>[],
) {
  for (const node of nodes) {
    if (
      node.kind === "action" &&
      (node.config?.actionType === "send_webhook" ||
        node.config?.actionType === "external_integration") &&
      typeof node.config?.url === "string" &&
      node.config.url.trim()
    ) {
      const ssrf = await validateWebhookUrl(node.config.url.trim());
      if (!ssrf.valid) {
        return ssrf.reason || "Invalid webhook URL";
      }
    }
  }
  return null;
}

router.get(
  "/workflows",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const workflows = await WorkflowAutomation.find({ formId: form.id }).sort({
      updatedAt: -1,
    });
    return sendSuccess(res, workflows);
  },
);

router.get(
  "/workflows/executions",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const logs = await WorkflowExecution.find({ formId: form.id })
      .sort({ createdAt: -1 })
      .limit(100);
    return sendSuccess(res, logs);
  },
);

router.post(
  "/workflows",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const parsed = workflowCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || "Invalid workflow payload",
        400,
      );
    }

    const urlError = await validateWorkflowNodeUrls(parsed.data.nodes);
    if (urlError) return sendError(res, urlError, 400);

    const wf = await WorkflowAutomation.create({
      formId: form.id,
      workspaceId: form.workspaceId || "default",
      name: parsed.data.name,
      description: parsed.data.description,
      enabled: parsed.data.enabled,
      triggerType: parsed.data.triggerType,
      scheduledAt: parsed.data.scheduledAt
        ? new Date(parsed.data.scheduledAt)
        : undefined,
      nodes: parsed.data.nodes,
      edges: parsed.data.edges,
      createdBy: req.user!.id,
    });

    return sendSuccess(res, wf, "Workflow created", 201);
  },
);

router.patch(
  "/workflows/:workflowId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const parsed = workflowUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || "Invalid workflow update",
        400,
      );
    }

    if (parsed.data.nodes) {
      const urlError = await validateWorkflowNodeUrls(parsed.data.nodes);
      if (urlError) return sendError(res, urlError, 400);
    }

    const updates: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.scheduledAt !== undefined) {
      updates.scheduledAt = parsed.data.scheduledAt
        ? new Date(parsed.data.scheduledAt)
        : null;
      updates.lastScheduledRunAt = null;
    }

    const wf = await WorkflowAutomation.findOneAndUpdate(
      { _id: req.params.workflowId as string, formId: form.id },
      { $set: updates },
      { returnDocument: "after" },
    );
    if (!wf) return sendError(res, "Workflow not found", 404);
    return sendSuccess(res, wf, "Workflow updated");
  },
);

router.delete(
  "/workflows/:workflowId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const deleted = await WorkflowAutomation.findOneAndDelete({
      _id: req.params.workflowId as string,
      formId: form.id,
    });
    if (!deleted) return sendError(res, "Workflow not found", 404);
    return sendSuccess(res, null, "Workflow deleted");
  },
);

router.post(
  "/workflows/:workflowId/test",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const form = await verifyFormOwner(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const wf = await WorkflowAutomation.findOne({
      _id: req.params.workflowId as string,
      formId: form.id,
    }).lean();
    if (!wf) return sendError(res, "Workflow not found", 404);

    const sampleData =
      req.body?.sampleData && typeof req.body.sampleData === "object"
        ? req.body.sampleData
        : {};

    const result = await runWorkflowGraph(wf, {
      form,
      submission: null,
      sampleData,
      isTest: true,
    });

    const execution = await WorkflowExecution.create({
      workflowId: String(wf._id),
      workflowName: wf.name,
      formId: form.id,
      workspaceId: form.workspaceId || "default",
      triggerType: wf.triggerType,
      idempotencyKey: `test_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
      status: result.failedError ? "failed" : "success",
      attempts: 1,
      maxAttempts: 1,
      isTest: true,
      stepLogs: result.stepLogs,
      error: result.failedError,
      startedAt: new Date(),
      completedAt: new Date(),
    });

    return sendSuccess(res, execution, "Workflow test completed");
  },
);

export default router;
