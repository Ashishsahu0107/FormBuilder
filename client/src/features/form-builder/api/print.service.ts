import apiClient from "@/shared/api/client";
import type {
  PrintHistoryItem,
  PrintSettings,
  PrintTemplateItem,
} from "../types/print";

export interface PdfExportPayload {
  mode: "blank" | "filled";
  submissionId?: string;
  answers?: Record<string, unknown>;
  printSettings?: Partial<PrintSettings>;
  includeRespondentInfo?: boolean;
}

const inFlightPdfRequests = new Map<string, Promise<Blob>>();

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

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

  generatePdfBlob: async (
    formId: string,
    payload: PdfExportPayload,
  ): Promise<Blob> => {
    const key = `${formId}:${JSON.stringify(payload)}`;
    const existing = inFlightPdfRequests.get(key);
    if (existing) return existing;

    const req = apiClient
      .post(`/forms/${formId}/pdf/export`, payload, {
        responseType: "blob",
      })
      .then((res) => new Blob([res.data], { type: "application/pdf" }))
      .finally(() => {
        inFlightPdfRequests.delete(key);
      });

    inFlightPdfRequests.set(key, req);
    return req;
  },

  exportPdf: async (
    formId: string,
    payload: PdfExportPayload,
    filename = "form.pdf",
  ) => {
    const blob = await printService.generatePdfBlob(formId, payload);
    triggerBlobDownload(blob, filename);
  },

  exportBulkPdf: async (
    formId: string,
    payload: {
      submissionIds?: string[];
      printSettings?: Partial<PrintSettings>;
      includeRespondentInfo?: boolean;
    },
    filename = "submissions-bulk.pdf",
  ) => {
    const res = await apiClient.post(
      `/forms/${formId}/pdf/export-bulk`,
      payload,
      { responseType: "blob" },
    );
    const blob = new Blob([res.data], { type: "application/pdf" });
    triggerBlobDownload(blob, filename);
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
