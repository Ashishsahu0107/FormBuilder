import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formsService } from "../api/forms.service";
import type {
  CreateFormRequest,
  Form,
  FormListParams,
} from "../types/forms.types";

export const formKeys = {
  all: ["forms-list"] as const,
  list: (params?: FormListParams) => ["forms-list", params] as const,
  detail: (id?: string) => ["form-detail", id] as const,
};

export function useFormsList(params?: FormListParams) {
  return useQuery({
    queryKey: formKeys.list(params),
    queryFn: () => formsService.getAll(params),
    staleTime: 60 * 1000,
  });
}

export function useFormDetail(id?: string) {
  return useQuery<Form>({
    queryKey: formKeys.detail(id),
    enabled: !!id,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const res = await formsService.getById(id!);
      return res.data.data;
    },
  });
}

export function useFormMutations() {
  const queryClient = useQueryClient();

  const invalidateAll = (id?: string) => {
    queryClient.invalidateQueries({ queryKey: formKeys.all });
    queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-recent-forms"] });
    if (id) queryClient.invalidateQueries({ queryKey: formKeys.detail(id) });
  };

  const createForm = useMutation({
    mutationFn: (payload: CreateFormRequest) => formsService.create(payload),
    onSuccess: () => invalidateAll(),
  });

  const duplicateForm = useMutation({
    mutationFn: (id: string) => formsService.duplicate(id),
    onSuccess: () => invalidateAll(),
  });

  const archiveForm = useMutation({
    mutationFn: (id: string) => formsService.archive(id),
    onSuccess: (_res, id) => invalidateAll(id),
  });

  const deleteForm = useMutation({
    mutationFn: (id: string) => formsService.delete(id),
    onSuccess: () => invalidateAll(),
  });

  return { createForm, duplicateForm, archiveForm, deleteForm, invalidateAll };
}
