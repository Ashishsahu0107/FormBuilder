import { useQuery, useQueryClient } from "@tanstack/react-query";
import { automationService } from "../api/automation.service";

export const automationKeys = {
  access: (formId?: string) => ["access-settings", formId] as const,
  schedules: (formId?: string) => ["form-schedules", formId] as const,
};

export function useFormAccessSettings(formId?: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: automationKeys.access(formId),
    queryFn: () => automationService.getAccessSettings(formId!),
    enabled: !!formId,
  });
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: automationKeys.access(formId) });
  return { ...query, invalidate };
}

export function useFormSchedules(formId?: string) {
  return useQuery({
    queryKey: automationKeys.schedules(formId),
    queryFn: () => automationService.getFormSchedules(formId!),
    enabled: !!formId,
  });
}
