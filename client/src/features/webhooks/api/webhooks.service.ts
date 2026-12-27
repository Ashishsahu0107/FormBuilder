import api from "@/shared/api/client";

export const webhooksService = {
  getAll: (formId: string) => api.get(`/forms/${formId}/webhooks`),
  create: (
    formId: string,
    data: { url: string; events?: string[]; enabled?: boolean },
  ) => api.post(`/forms/${formId}/webhooks`, data),
  update: (
    formId: string,
    webhookId: string,
    data: { url?: string; events?: string[]; enabled?: boolean },
  ) => api.patch(`/forms/${formId}/webhooks/${webhookId}`, data),
  delete: (formId: string, webhookId: string) =>
    api.delete(`/forms/${formId}/webhooks/${webhookId}`),
  regenerateSecret: (formId: string, webhookId: string) =>
    api.post(`/forms/${formId}/webhooks/${webhookId}/regenerate-secret`),
  getLogs: (formId: string) => api.get(`/forms/${formId}/webhooks/logs`),
  retryLog: (formId: string, logId: string) =>
    api.post(`/forms/${formId}/webhooks/logs/${logId}/retry`),
};
