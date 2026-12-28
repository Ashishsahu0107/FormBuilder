import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { fieldGroupsService } from "../api/fieldGroups.service";
import type {
  CreateFieldGroupInput,
  UpdateFieldGroupInput,
} from "../types/fieldGroups.types";

export const fieldGroupsQueryKey = (search?: string) =>
  ["field-groups", search || ""] as const;

export function useFieldGroups(search?: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: fieldGroupsQueryKey(search),
    queryFn: async () => {
      const res = await fieldGroupsService.getAll(
        search?.trim() ? { search: search.trim() } : undefined,
      );
      return res.data.data;
    },
    staleTime: 60_000,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["field-groups"] });
  };

  const createMutation = useMutation({
    mutationFn: (input: CreateFieldGroupInput) =>
      fieldGroupsService.create(input),
    onSuccess: () => {
      invalidate();
      toast.success("Field group saved");
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to save field group",
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateFieldGroupInput }) =>
      fieldGroupsService.update(id, data),
    onSuccess: () => {
      invalidate();
      toast.success("Field group updated");
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to update field group",
      );
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => fieldGroupsService.duplicate(id),
    onSuccess: () => {
      invalidate();
      toast.success("Field group duplicated");
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to duplicate field group",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => fieldGroupsService.delete(id),
    onSuccess: () => {
      invalidate();
      toast.success("Field group deleted");
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to delete field group",
      );
    },
  });

  const insertGroupMutation = useMutation({
    mutationFn: (id: string) => fieldGroupsService.useGroup(id),
    onSuccess: () => {
      invalidate();
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to insert field group",
      );
    },
  });

  return {
    groups: query.data || [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    createGroup: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateGroup: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    duplicateGroup: duplicateMutation.mutateAsync,
    deleteGroup: deleteMutation.mutateAsync,
    insertGroup: insertGroupMutation.mutateAsync,
  };
}
