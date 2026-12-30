import api from "@/shared/api/client";

export interface PublishingPayload {
  maxResponses?: number | null;
  expiresAt?: string | null;
  scheduledAt?: string | null;
  isPaused?: boolean;
  publishingSettings?: {
    allowMultipleResponses?: boolean;
    requireAuth?: boolean;
    notifyOnSubmission?: boolean;
    notificationEmail?: string;
    webhookUrl?: string;
    dailySummary?: boolean;
  };
}

export interface FormApprovalEntry {
  id: string;
  formId: string;
  versionId: string;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  comment?: string;
  by:
    | string
    | {
        _id?: string;
        id?: string;
        name: string;
        email: string;
        role: string;
      };
  createdAt: string;
}

export const workflowService = {
  submitForReview: (formId: string, comment?: string) =>
    api.post(`/forms/${formId}/submit-review`, { comment }),
  startReview: (formId: string, comment?: string) =>
    api.post(`/forms/${formId}/start-review`, { comment }),
  approve: (formId: string, comment?: string) =>
    api.post(`/forms/${formId}/approve`, { comment }),
  reject: (formId: string, comment: string) =>
    api.post(`/forms/${formId}/reject`, { comment }),
  addComment: (formId: string, comment: string) =>
    api.post(`/forms/${formId}/approval-comment`, { comment }),
  getApprovals: (formId: string) =>
    api.get<{ success: boolean; data: FormApprovalEntry[] }>(
      `/forms/${formId}/approvals`,
    ),
  publish: (formId: string, payload?: PublishingPayload) =>
    api.post(`/forms/${formId}/publish`, payload || {}),
  unpublish: (formId: string) => api.post(`/forms/${formId}/unpublish`),
  republish: (formId: string) => api.post(`/forms/${formId}/republish`),
  updatePublishingSettings: (formId: string, payload: PublishingPayload) =>
    api.patch(`/forms/${formId}/publishing-settings`, payload),
  getQrCode: (formId: string) =>
    api.get<{
      success: boolean;
      data: { publicUrl: string; qrDataUrl: string };
    }>(`/forms/${formId}/qrcode`, {
      params: { origin: window.location.origin },
    }),
  activate: (formId: string) => api.post(`/forms/${formId}/activate`),
  deactivate: (formId: string) => api.post(`/forms/${formId}/deactivate`),
  archive: (formId: string) => api.post(`/forms/${formId}/archive`),
};
