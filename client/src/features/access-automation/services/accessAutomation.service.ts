import api from "@/lib/api/client";

export const accessAutomationService = {
  // 1. QR Code
  getQrSettings: (formId: string) => api.get(`/forms/${formId}/qr`),
  updateQrSettings: (
    formId: string,
    payload: { enabled?: boolean; regenerate?: boolean },
  ) => api.patch(`/forms/${formId}/qr`, payload),
  downloadQr: async (
    formId: string,
    format: "png" | "svg" | "pdf",
    filename: string,
  ) => {
    const res = await api.get(`/forms/${formId}/qr/download?format=${format}`, {
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  // 2. Expiry & Duplicate & Offline Settings
  getAccessSettings: (formId: string) =>
    api.get(`/forms/${formId}/access-settings`),
  updateAccessSettings: (formId: string, data: Record<string, unknown>) =>
    api.patch(`/forms/${formId}/access-settings`, data),
  reopenForm: (formId: string, payload?: { extendHours?: number; expiresAt?: string }) =>
    api.post(`/forms/${formId}/reopen`, payload || {}),

  // 3. Print History
  getPrintHistory: (params: Record<string, unknown>) =>
    api.get("/print-history", { params }),
  getPrintHistoryItem: (historyId: string) =>
    api.get(`/print-history/${historyId}`),
  exportPrintHistoryCsv: async (params: Record<string, unknown>) => {
    const res = await api.get("/print-history/export", {
      params,
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = "print-history.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  // 4. Webhooks
  getWebhooks: (formId: string) => api.get(`/forms/${formId}/webhooks`),
  createWebhook: (
    formId: string,
    data: { url: string; events: string[]; enabled?: boolean },
  ) => api.post(`/forms/${formId}/webhooks`, data),
  updateWebhook: (
    formId: string,
    webhookId: string,
    data: { url?: string; events?: string[]; enabled?: boolean },
  ) => api.patch(`/forms/${formId}/webhooks/${webhookId}`, data),
  deleteWebhook: (formId: string, webhookId: string) =>
    api.delete(`/forms/${formId}/webhooks/${webhookId}`),
  regenerateWebhookSecret: (formId: string, webhookId: string) =>
    api.post(`/forms/${formId}/webhooks/${webhookId}/regenerate-secret`),
  getWebhookLogs: (formId: string) =>
    api.get(`/forms/${formId}/webhooks/logs`),
  retryWebhookLog: (formId: string, logId: string) =>
    api.post(`/forms/${formId}/webhooks/logs/${logId}/retry`),

  // 5. Scheduled Forms
  getAllSchedules: (params?: Record<string, unknown>) =>
    api.get("/schedules", { params }),
  getFormSchedules: (formId: string) => api.get(`/forms/${formId}/schedules`),
  createSchedule: (
    formId: string,
    data: { openAt?: string | null; closeAt?: string | null; timezone: string },
  ) => api.post(`/forms/${formId}/schedules`, data),
  updateSchedule: (scheduleId: string, data: Record<string, unknown>) =>
    api.patch(`/schedules/${scheduleId}`, data),
  cancelSchedule: (scheduleId: string) => api.delete(`/schedules/${scheduleId}`),
};
