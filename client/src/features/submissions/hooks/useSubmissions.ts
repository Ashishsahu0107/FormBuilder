import { useQuery, useQueryClient } from "@tanstack/react-query";
import { submissionsService } from "../api/submissions.service";

export const submissionKeys = {
  byForm: (formId?: string, params?: Record<string, unknown>) =>
    ["form-submissions", formId, params] as const,
  detail: (formId?: string, subId?: string) =>
    ["submission-detail", formId, subId] as const,
  global: (params?: Record<string, unknown>) =>
    ["dashboard-responses", params] as const,
};

export function useFormSubmissions(
  formId?: string,
  params?: Record<string, unknown>,
) {
  return useQuery({
    queryKey: submissionKeys.byForm(formId, params),
    queryFn: () => submissionsService.getAll(formId!, params),
    enabled: !!formId,
    staleTime: 30 * 1000,
  });
}

export function useSubmissionDetail(formId?: string, subId?: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: submissionKeys.detail(formId, subId),
    queryFn: () => submissionsService.getById(formId!, subId!),
    enabled: !!formId && !!subId,
  });
  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: submissionKeys.detail(formId, subId),
    });
  return { ...query, invalidate };
}
