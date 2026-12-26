import api from "@/lib/api/client";
import type { FormThemeConfig } from "../types/theme";

export interface SavedThemeRecord {
  id: string;
  name: string;
  userId: string;
  config: FormThemeConfig;
  createdAt: string;
  updatedAt: string;
}

export const themesService = {
  getAll: () =>
    api.get<{ success: boolean; data: SavedThemeRecord[] }>("/themes"),

  create: (name: string, config: FormThemeConfig) =>
    api.post<{ success: boolean; data: SavedThemeRecord }>("/themes", {
      name,
      config,
    }),

  update: (id: string, data: { name?: string; config?: FormThemeConfig }) =>
    api.patch<{ success: boolean; data: SavedThemeRecord }>(
      `/themes/${id}`,
      data,
    ),

  delete: (id: string) => api.delete(`/themes/${id}`),

  updateFormTheme: (formId: string, themeConfig: FormThemeConfig) =>
    api.patch<{ success: boolean; data: { themeConfig: FormThemeConfig } }>(
      `/forms/${formId}/theme`,
      { themeConfig },
    ),

  resetFormTheme: (formId: string) =>
    api.post(`/forms/${formId}/theme/reset`),
};
