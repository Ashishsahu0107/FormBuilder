import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formsService } from "@/features/forms/api/forms.service";
import type { Form } from "../types/schema";

export const formQueryKey = (id?: string) => ["form-detail", id] as const;

export function useFormQuery(id?: string) {
  return useQuery<Form>({
    queryKey: formQueryKey(id),
    enabled: !!id,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const res = await formsService.getById(id!);
      return res.data.data;
    },
  });
}

export function useInvalidateForm() {
  const queryClient = useQueryClient();
  return (id?: string) => {
    if (id) {
      queryClient.invalidateQueries({ queryKey: formQueryKey(id) });
    }
    queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-recent-forms"] });
  };
}
