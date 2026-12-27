import api from "@/shared/api/client";

export const submissionsService = {
  getAll: (
    formId: string,
    params?: {
      page?: number;
      limit?: number;
      filter?: "all" | "unread" | "read" | "starred" | "archived";
      status?: string;
      search?: string;
      startDate?: string;
      endDate?: string;
      sortBy?: string;
      sortOrder?: "asc" | "desc";
    },
  ) => {
    return api.get(`/forms/${formId}/submissions`, { params });
  },
  getById: (formId: string, subId: string) => {
    return api.get(`/forms/${formId}/submissions/${subId}`);
  },
  update: (
    formId: string,
    subId: string,
    data: {
      status?: string;
      isRead?: boolean;
      isStarred?: boolean;
      isArchived?: boolean;
    },
  ) => {
    return api.patch(`/forms/${formId}/submissions/${subId}`, data);
  },
  addNote: (formId: string, subId: string, text: string) => {
    return api.post(`/forms/${formId}/submissions/${subId}/notes`, { text });
  },
  bulk: (
    formId: string,
    action:
      | "mark_read"
      | "mark_unread"
      | "star"
      | "unstar"
      | "archive"
      | "unarchive"
      | "delete",
    ids: string[],
  ) => {
    return api.post(`/forms/${formId}/submissions/bulk`, { action, ids });
  },
  delete: (formId: string, subId: string) => {
    return api.delete(`/forms/${formId}/submissions/${subId}`);
  },
  getDashboardResponses: (params?: {
    page?: number;
    limit?: number;
    formId?: string;
    search?: string;
    status?: string;
  }) => {
    return api.get("/dashboard/responses", { params });
  },
  getAnalytics: (formId: string) => {
    return api.get(`/forms/${formId}/submissions/analytics`);
  },
  exportFile: (
    formId: string,
    format: "csv" | "xlsx" | "pdf" | "json",
    params?: {
      ids?: string;
      startDate?: string;
      endDate?: string;
      filter?: string;
      columns?: string;
    },
  ) => {
    return api.get(`/forms/${formId}/submissions/export`, {
      params: { format, ...params },
      responseType: "blob",
    });
  },
};
