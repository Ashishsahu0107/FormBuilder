import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { templatesService } from "../api/templates.service";

export const templateKeys = {
  all: ["templates"] as const,
  list: (params?: Record<string, unknown>) => ["templates", params] as const,
};

export function useTemplates(params?: Record<string, unknown>) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: templateKeys.list(params),
    queryFn: () => templatesService.getAll(params),
    staleTime: 2 * 60 * 1000,
  });

  const useTemplate = useMutation({
    mutationFn: (id: string) => templatesService.useTemplate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forms-list"] });
    },
  });

  return { ...query, useTemplate };
}
