import api from "@/shared/api/client";
import type {
  CreateFieldGroupInput,
  FieldGroup,
  UpdateFieldGroupInput,
} from "../types/fieldGroups.types";
import type { FormField } from "@/features/form-builder/types/schema";

export const fieldGroupsService = {
  getAll: (params?: { search?: string }) =>
    api.get<{ success: boolean; data: FieldGroup[] }>("/field-groups", {
      params,
    }),
  create: (data: CreateFieldGroupInput) =>
    api.post<{ success: boolean; data: FieldGroup }>("/field-groups", data),
  update: (id: string, data: UpdateFieldGroupInput) =>
    api.patch<{ success: boolean; data: FieldGroup }>(
      `/field-groups/${id}`,
      data,
    ),
  duplicate: (id: string) =>
    api.post<{ success: boolean; data: FieldGroup }>(
      `/field-groups/${id}/duplicate`,
    ),
  useGroup: (id: string) =>
    api.post<{
      success: boolean;
      data: { group: FieldGroup; fields: FormField[] };
    }>(`/field-groups/${id}/use`),
  delete: (id: string) =>
    api.delete<{ success: boolean; data: null }>(`/field-groups/${id}`),
};
