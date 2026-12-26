import api from "@/lib/api/client";

export const automationsService = {
  // Webhooks
  getWebhooks: (formId: string) => api.get(`/forms/${formId}/webhooks`),
  createWebhook: (
    formId: string,
    data: { url: string; events?: string[]; enabled?: boolean },
  ) => api.post(`/forms/${formId}/webhooks`, data),
  updateWebhook: (formId: string, webhookId: string, data: any) =>
    api.patch(`/forms/${formId}/webhooks/${webhookId}`, data),
  deleteWebhook: (formId: string, webhookId: string) =>
    api.delete(`/forms/${formId}/webhooks/${webhookId}`),
  getWebhookLogs: (formId: string) =>
    api.get(`/forms/${formId}/webhooks/logs`),
  retryWebhookLog: (formId: string, logId: string) =>
    api.post(`/forms/${formId}/webhooks/logs/${logId}/retry`),

  // Email Automations
  getAutomations: (formId: string) => api.get(`/forms/${formId}/automations`),
  createAutomation: (formId: string, data: any) =>
    api.post(`/forms/${formId}/automations`, data),
  updateAutomation: (formId: string, autoId: string, data: any) =>
    api.patch(`/forms/${formId}/automations/${autoId}`, data),
  deleteAutomation: (formId: string, autoId: string) =>
    api.delete(`/forms/${formId}/automations/${autoId}`),
  getAutomationLogs: (formId: string) =>
    api.get(`/forms/${formId}/automations/logs`),

  // Access Control, CAPTCHA & Save-and-Continue
  updateAccessSettings: (formId: string, data: any) =>
    api.patch(`/forms/${formId}/access-settings`, data),
};
