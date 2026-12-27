import api from "@/shared/api/client";
import type { ApiResponse, PaginatedResponse } from "@/shared/types/api.types";
import type {
  CreateFormRequest,
  Form,
  FormListParams,
  FormSchema,
  UpdateFormRequest,
} from "../types/forms.types";

export const formsService = {
  getAll: (params?: FormListParams) =>
    api.get<PaginatedResponse<Form>>("/forms", { params }),

  getById: (id: string) => api.get<ApiResponse<Form>>(`/forms/${id}`),

  create: (data: CreateFormRequest) =>
    api.post<ApiResponse<Form>>("/forms", data),

  update: (id: string, data: UpdateFormRequest) =>
    api.patch<ApiResponse<Form>>(`/forms/${id}`, data),

  delete: (id: string) => api.delete<ApiResponse<null>>(`/forms/${id}`),

  duplicate: (id: string) =>
    api.post<ApiResponse<Form>>(`/forms/${id}/duplicate`),

  archive: (id: string) => api.post<ApiResponse<Form>>(`/forms/${id}/archive`),

  saveSchema: (formId: string, versionId: string, schema: FormSchema) =>
    api.patch<ApiResponse<any>>(`/forms/${formId}/versions/${versionId}`, {
      schema,
    }),

  publish: (id: string, settings?: Record<string, unknown>) =>
    api.post<ApiResponse<Form>>(`/forms/${id}/publish`, settings || {}),

  unpublish: (id: string) =>
    api.post<ApiResponse<Form>>(`/forms/${id}/unpublish`),

  republish: (id: string) =>
    api.post<ApiResponse<Form>>(`/forms/${id}/republish`),

  updatePublishingSettings: (id: string, settings: Record<string, unknown>) =>
    api.patch<ApiResponse<Form>>(`/forms/${id}/publishing-settings`, settings),

  getQrCode: (id: string) =>
    api.get<ApiResponse<{ publicUrl: string; qrDataUrl: string }>>(
      `/forms/${id}/qrcode`,
    ),

  submitForReview: (id: string) =>
    api.post<ApiResponse<Form>>(`/forms/${id}/submit-review`),

  approve: (id: string) => api.post<ApiResponse<Form>>(`/forms/${id}/approve`),

  activate: (id: string) =>
    api.post<ApiResponse<Form>>(`/forms/${id}/activate`),

  deactivate: (id: string) =>
    api.post<ApiResponse<Form>>(`/forms/${id}/deactivate`),
};
