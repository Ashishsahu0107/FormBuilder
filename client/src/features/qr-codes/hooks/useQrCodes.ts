import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qrCodesService } from "../api/qrCodes.service";
import type { UpdateQrSettingsPayload } from "../types/qrCodes.types";

export const qrCodesQueryKeys = {
  detail: (formId: string) => ["qr-codes", formId] as const,
};

export function useQrSettings(formId?: string) {
  return useQuery({
    queryKey: qrCodesQueryKeys.detail(formId || ""),
    queryFn: async () => {
      const res = await qrCodesService.getQrSettings(formId!);
      return res.data;
    },
    enabled: Boolean(formId),
  });
}

export function useUpdateQrSettings(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateQrSettingsPayload) =>
      qrCodesService.updateQrSettings(formId, payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: qrCodesQueryKeys.detail(formId),
      });
    },
  });
}
