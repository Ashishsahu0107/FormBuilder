import api from "@/shared/api/client";
import type {
  WorkflowAutomationItem,
  WorkflowExecutionItem,
} from "../types/automation.types";

export const automationService = {
  getEmailAutomations: (formId: string) =>
    api.get(`/forms/${formId}/automations`),
  createEmailAutomation: (formId: string, data: Record<string, unknown>) =>
    api.post(`/forms/${formId}/automations`, data),
  updateEmailAutomation: (
    formId: string,
    autoId: string,
    data: Record<string, unknown>,
  ) => api.patch(`/forms/${formId}/automations/${autoId}`, data),
  deleteEmailAutomation: (formId: string, autoId: string) =>
    api.delete(`/forms/${formId}/automations/${autoId}`),
  getEmailLogs: (formId: string) =>
    api.get(`/forms/${formId}/automations/logs`),

  getAccessSettings: (formId: string) =>
    api.get(`/forms/${formId}/access-settings`),
  updateAccessSettings: (formId: string, data: Record<string, unknown>) =>
    api.patch(`/forms/${formId}/access-settings`, data),
  reopenForm: (
    formId: string,
    payload?: { extendHours?: number; expiresAt?: string },
  ) => api.post(`/forms/${formId}/reopen`, payload || {}),

  getAllSchedules: (params?: Record<string, unknown>) =>
    api.get("/schedules", { params }),
  getFormSchedules: (formId: string) => api.get(`/forms/${formId}/schedules`),
  createSchedule: (
    formId: string,
    data: { openAt?: string | null; closeAt?: string | null; timezone: string },
  ) => api.post(`/forms/${formId}/schedules`, data),
  updateSchedule: (scheduleId: string, data: Record<string, unknown>) =>
    api.patch(`/schedules/${scheduleId}`, data),
  cancelSchedule: (scheduleId: string) =>
    api.delete(`/schedules/${scheduleId}`),

  // Visual No-Code Workflows
  getWorkflows: (formId: string) =>
    api.get<{ success: boolean; data: WorkflowAutomationItem[] }>(
      `/forms/${formId}/workflows`,
    ),
  createWorkflow: (formId: string, data: Partial<WorkflowAutomationItem>) =>
    api.post<{ success: boolean; data: WorkflowAutomationItem }>(
      `/forms/${formId}/workflows`,
      data,
    ),
  updateWorkflow: (
    formId: string,
    workflowId: string,
    data: Partial<WorkflowAutomationItem>,
  ) =>
    api.patch<{ success: boolean; data: WorkflowAutomationItem }>(
      `/forms/${formId}/workflows/${workflowId}`,
      data,
    ),
  deleteWorkflow: (formId: string, workflowId: string) =>
    api.delete(`/forms/${formId}/workflows/${workflowId}`),
  testWorkflow: (
    formId: string,
    workflowId: string,
    sampleData: Record<string, unknown>,
  ) =>
    api.post<{ success: boolean; data: WorkflowExecutionItem }>(
      `/forms/${formId}/workflows/${workflowId}/test`,
      { sampleData },
    ),
  getWorkflowExecutions: (formId: string) =>
    api.get<{ success: boolean; data: WorkflowExecutionItem[] }>(
      `/forms/${formId}/workflows/executions`,
    ),
};
