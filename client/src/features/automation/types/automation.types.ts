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
