import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type {
  FormAccessSettings,
  FormSchedule,
  ReopenFormPayload,
} from "../types/settings.types";

export const settingsService = {
  getAccessSettings: (formId: string) =>
    api.get<ApiResponse<FormAccessSettings>>(
      `/forms/${formId}/access-settings`,
    ),
  updateAccessSettings: (formId: string, data: FormAccessSettings) =>
    api.patch<ApiResponse<FormAccessSettings>>(
      `/forms/${formId}/access-settings`,
      data,
    ),
  reopenForm: (formId: string, payload?: ReopenFormPayload) =>
    api.post(`/forms/${formId}/reopen`, payload || {}),
  getAllSchedules: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<FormSchedule[]>>("/schedules", { params }),
  getFormSchedules: (formId: string) =>
    api.get<ApiResponse<FormSchedule[]>>(`/forms/${formId}/schedules`),
  createSchedule: (
    formId: string,
    data: { openAt?: string | null; closeAt?: string | null; timezone: string },
  ) => api.post<ApiResponse<FormSchedule>>(`/forms/${formId}/schedules`, data),
  updateSchedule: (scheduleId: string, data: Record<string, unknown>) =>
    api.patch<ApiResponse<FormSchedule>>(`/schedules/${scheduleId}`, data),
  cancelSchedule: (scheduleId: string) =>
    api.delete(`/schedules/${scheduleId}`),
};
