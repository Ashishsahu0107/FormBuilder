export interface EmailAutomationItem {
  id: string;
  name: string;
  trigger: "submission" | "conditional";
  recipientType: "owner" | "respondent" | "custom";
  subject: string;
  bodyTemplate: string;
  enabled: boolean;
}

export interface FormScheduleItem {
  id: string;
  formId: string;
  openAt?: string;
  closeAt?: string;
  timezone: string;
  status: "upcoming" | "active" | "completed" | "cancelled";
  executionLogs: {
    action: string;
    executedAt: string;
    status: string;
    message: string;
  }[];
}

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

export interface WorkflowNode {
  id: string;
  kind: "trigger" | "condition" | "action";
  label: string;
  position: { x: number; y: number };
  config: Record<string, any>;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  branch?: "default" | "true" | "false";
}

export interface WorkflowAutomationItem {
  id: string;
  formId: string;
  name: string;
  description?: string;
  enabled: boolean;
  triggerType: WorkflowTriggerType;
  scheduledAt?: string | null;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  runCount: number;
  lastRunAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowExecutionItem {
  id: string;
  workflowId: string;
  workflowName: string;
  formId: string;
  triggerType: string;
  status: "pending" | "running" | "success" | "failed";
  attempts: number;
  maxAttempts: number;
  isTest: boolean;
  stepLogs: {
    nodeId: string;
    kind: string;
    label: string;
    status: "success" | "failed" | "skipped";
    message?: string;
    durationMs?: number;
    timestamp: string;
  }[];
  error?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}
