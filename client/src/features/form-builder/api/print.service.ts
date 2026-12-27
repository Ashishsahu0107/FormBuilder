import apiClient from "@/shared/api/client";
import type {
  PrintHistoryItem,
  PrintSettings,
  PrintTemplateItem,
} from "../types/print";

export const printService = {
  getSettings: (formId: string) =>
    apiClient.get<{ success: boolean; data: PrintSettings }>(
      `/forms/${formId}/print-settings`,
    ),

  updateSettings: (formId: string, data: Partial<PrintSettings>) =>
    apiClient.patch<{ success: boolean; data: PrintSettings }>(
      `/forms/${formId}/print-settings`,
      data,
    ),

  previewLayout: (
    formId: string,
    payload: {
      mode: "blank" | "filled";
      answers?: Record<string, unknown>;
      printSettings?: Partial<PrintSettings>;
    },
  ) => apiClient.post(`/forms/${formId}/print-preview`, payload),

  getSubmissionPrintData: (formId: string, submissionId: string) =>
    apiClient.get(`/forms/${formId}/submissions/${submissionId}/print`),

  exportPdf: async (
    formId: string,
    payload: {
      mode: "blank" | "filled";
      submissionId?: string;
      answers?: Record<string, unknown>;
      printSettings?: Partial<PrintSettings>;
      includeRespondentInfo?: boolean;
    },
    filename = "form.pdf",
  ) => {
    const res = await apiClient.post(`/forms/${formId}/pdf/export`, payload, {
      responseType: "blob",
    });
    const blob = new Blob([res.data], { type: "application/pdf" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  getTemplates: (formId: string) =>
    apiClient.get<{ success: boolean; data: PrintTemplateItem[] }>(
      `/forms/${formId}/print-templates`,
    ),

  createTemplate: (
    formId: string,
    data: {
      name: string;
      description?: string;
      category?: string;
      isPublic?: boolean;
      printSettings: Partial<PrintSettings>;
    },
  ) =>
    apiClient.post<{ success: boolean; data: PrintTemplateItem }>(
      `/forms/${formId}/print-templates`,
      data,
    ),

  updateTemplate: (
    formId: string,
    templateId: string,
    data: Partial<PrintTemplateItem>,
  ) =>
    apiClient.patch<{ success: boolean; data: PrintTemplateItem }>(
      `/forms/${formId}/print-templates/${templateId}`,
      data,
    ),

  deleteTemplate: (formId: string, templateId: string) =>
    apiClient.delete(`/forms/${formId}/print-templates/${templateId}`),

  getHistory: (formId: string) =>
    apiClient.get<{ success: boolean; data: PrintHistoryItem[] }>(
      `/forms/${formId}/print-history`,
    ),
};
