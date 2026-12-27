import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { settingsService } from "../api/settings.service";
import type {
  FormAccessSettings,
  ReopenFormPayload,
} from "../types/settings.types";

export const settingsQueryKeys = {
  access: (formId: string) => ["settings", "access", formId] as const,
  schedules: (params?: Record<string, unknown>) =>
    ["settings", "schedules", params] as const,
  formSchedules: (formId: string) =>
    ["settings", "form-schedules", formId] as const,
};

export function useAccessSettings(formId?: string) {
  return useQuery({
    queryKey: settingsQueryKeys.access(formId || ""),
    queryFn: async () => {
      const res = await settingsService.getAccessSettings(formId!);
      return res.data;
    },
    enabled: Boolean(formId),
  });
}

export function useUpdateAccessSettings(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: FormAccessSettings) =>
      settingsService.updateAccessSettings(formId, data).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: settingsQueryKeys.access(formId),
      });
    },
  });
}

export function useReopenForm(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload?: ReopenFormPayload) =>
      settingsService.reopenForm(formId, payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: settingsQueryKeys.access(formId),
      });
    },
  });
}
