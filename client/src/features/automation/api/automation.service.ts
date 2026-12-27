import api from "@/shared/api/client";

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
};
