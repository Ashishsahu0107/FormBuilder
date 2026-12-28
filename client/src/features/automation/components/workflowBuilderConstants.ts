import { Mail, Bell, Webhook, UserPlus, CheckCircle, Clock, RefreshCw, Share2 } from "lucide-react";
import type {
  WorkflowActionType,
  WorkflowConditionOperator,
  WorkflowEdge,
  WorkflowNode,
  WorkflowTriggerType,
} from "../types/automation.types";

export const TRIGGER_OPTIONS: { value: WorkflowTriggerType; label: string }[] = [
  { value: "form_submitted", label: "Form Submitted" },
  { value: "form_updated", label: "Form Updated" },
  { value: "form_approved", label: "Form Approved" },
  { value: "form_rejected", label: "Form Rejected" },
  { value: "form_expired", label: "Form Expired" },
  { value: "approval_pending", label: "Approval Pending" },
  { value: "scheduled_datetime", label: "Scheduled Date / Time" },
];

export const ACTION_OPTIONS: {
  value: WorkflowActionType;
  label: string;
  icon: any;
}[] = [
  { value: "send_email", label: "Send Email (EmailJS)", icon: Mail },
  { value: "create_notification", label: "In-App Notification", icon: Bell },
  { value: "send_webhook", label: "Send Webhook", icon: Webhook },
  { value: "assign_submission", label: "Assign to Member", icon: UserPlus },
  { value: "start_approval", label: "Start Approval", icon: CheckCircle },
  { value: "send_reminder", label: "Send Reminder", icon: Clock },
  {
    value: "update_submission_status",
    label: "Update Submission Status",
    icon: RefreshCw,
  },
  {
    value: "external_integration",
    label: "External Integration",
    icon: Share2,
  },
];

export const CONDITION_OPERATORS: {
  value: WorkflowConditionOperator;
  label: string;
}[] = [
  { value: "equals", label: "Equals" },
  { value: "not_equals", label: "Not Equals" },
  { value: "contains", label: "Contains" },
  { value: "not_contains", label: "Does Not Contain" },
  { value: "greater_than", label: "Greater Than" },
  { value: "less_than", label: "Less Than" },
];

export function createDefaultWorkflowDraft(): {
  name: string;
  triggerType: WorkflowTriggerType;
  enabled: boolean;
  scheduledAt?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
} {
  return {
    name: "New Automation Workflow",
    triggerType: "form_submitted",
    enabled: false,
    nodes: [
      {
        id: "node_trigger",
        kind: "trigger",
        label: "Form Submitted",
        position: { x: 40, y: 40 },
        config: { triggerType: "form_submitted" },
      },
      {
        id: "node_action_1",
        kind: "action",
        label: "In-App Notification",
        position: { x: 40, y: 180 },
        config: {
          actionType: "create_notification",
          title: "New submission on {{formTitle}}",
          message: "Submission {{referenceNumber}} received.",
        },
      },
    ],
    edges: [
      {
        id: "edge_1",
        source: "node_trigger",
        target: "node_action_1",
        branch: "default",
      },
    ],
  };
}
