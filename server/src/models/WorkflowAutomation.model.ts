import mongoose, { Schema } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export type WorkflowTriggerType =
  | "form_submitted"
  | "form_updated"
  | "form_approved"
  | "form_rejected"
  | "form_expired"
  | "approval_pending"
  | "scheduled_datetime";

export type WorkflowConditionOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "not_contains"
  | "greater_than"
  | "less_than";

export type WorkflowActionType =
  | "send_email"
  | "create_notification"
  | "send_webhook"
  | "assign_submission"
  | "start_approval"
  | "send_reminder"
  | "update_submission_status"
  | "external_integration";

export interface IWorkflowNode {
  id: string;
  kind: "trigger" | "condition" | "action";
  label: string;
  position: { x: number; y: number };
  config: Record<string, any>;
}

export interface IWorkflowEdge {
  id: string;
  source: string;
  target: string;
  branch?: "default" | "true" | "false";
}

export interface IWorkflowAutomation {
  _id: string;
  formId: string;
  workspaceId: string;
  name: string;
  description?: string;
  enabled: boolean;
  triggerType: WorkflowTriggerType;
  scheduledAt?: Date;
  lastScheduledRunAt?: Date;
  nodes: IWorkflowNode[];
  edges: IWorkflowEdge[];
  runCount: number;
  lastRunAt?: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const workflowAutomationSchema = new Schema<IWorkflowAutomation>(
  {
    _id: { type: String, default: () => uuidv4() },
    formId: { type: String, required: true, index: true },
    workspaceId: { type: String, default: "default", index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 500 },
    enabled: { type: Boolean, default: false, index: true },
    triggerType: {
      type: String,
      enum: [
        "form_submitted",
        "form_updated",
        "form_approved",
        "form_rejected",
        "form_expired",
        "approval_pending",
        "scheduled_datetime",
      ],
      required: true,
      index: true,
    },
    scheduledAt: { type: Date },
    lastScheduledRunAt: { type: Date },
    nodes: { type: Schema.Types.Mixed, default: () => [] },
    edges: { type: Schema.Types.Mixed, default: () => [] },
    runCount: { type: Number, default: 0 },
    lastRunAt: { type: Date },
    createdBy: { type: String, ref: "User", required: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc: unknown, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        delete ret._id;
      },
    },
  },
);

workflowAutomationSchema.index({ formId: 1, enabled: 1, triggerType: 1 });

export const WorkflowAutomation = mongoose.model<IWorkflowAutomation>(
  "WorkflowAutomation",
  workflowAutomationSchema,
);

export interface IWorkflowStepLog {
  nodeId: string;
  kind: string;
  label: string;
  status: "success" | "failed" | "skipped";
  message?: string;
  durationMs?: number;
  timestamp: Date;
}

export interface IWorkflowExecution {
  _id: string;
  workflowId: string;
  workflowName: string;
  formId: string;
  workspaceId: string;
  submissionId?: string;
  triggerType: string;
  idempotencyKey: string;
  status: "pending" | "running" | "success" | "failed";
  attempts: number;
  maxAttempts: number;
  isTest: boolean;
  stepLogs: IWorkflowStepLog[];
  error?: string;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const workflowExecutionSchema = new Schema<IWorkflowExecution>(
  {
    _id: { type: String, default: () => uuidv4() },
    workflowId: { type: String, required: true, index: true },
    workflowName: { type: String, required: true },
    formId: { type: String, required: true, index: true },
    workspaceId: { type: String, default: "default", index: true },
    submissionId: { type: String },
    triggerType: { type: String, required: true },
    idempotencyKey: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "running", "success", "failed"],
      default: "pending",
      index: true,
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    isTest: { type: Boolean, default: false },
    stepLogs: { type: Schema.Types.Mixed, default: () => [] },
    error: { type: String },
    startedAt: { type: Date },
    completedAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc: unknown, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        delete ret._id;
      },
    },
  },
);

workflowExecutionSchema.index(
  { workflowId: 1, idempotencyKey: 1 },
  { unique: true },
);
workflowExecutionSchema.index({ formId: 1, createdAt: -1 });

export const WorkflowExecution = mongoose.model<IWorkflowExecution>(
  "WorkflowExecution",
  workflowExecutionSchema,
);
