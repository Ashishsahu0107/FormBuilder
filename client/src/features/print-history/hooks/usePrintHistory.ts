import { useQuery } from "@tanstack/react-query";
import { printHistoryService } from "../api/printHistory.service";
import type { PrintHistoryQueryParams } from "../types/printHistory.types";

export const printHistoryQueryKeys = {
  all: ["print-history"] as const,
  list: (params: PrintHistoryQueryParams) =>
    ["print-history", "list", params] as const,
  detail: (id: string) => ["print-history", "detail", id] as const,
};

export function usePrintHistory(params: PrintHistoryQueryParams = {}) {
  return useQuery({
    queryKey: printHistoryQueryKeys.list(params),
    queryFn: async () => {
      const res = await printHistoryService.getPrintHistory(params);
      return res.data;
    },
  });
}

export function usePrintHistoryItem(historyId?: string) {
  return useQuery({
    queryKey: printHistoryQueryKeys.detail(historyId || ""),
    queryFn: async () => {
      const res = await printHistoryService.getPrintHistoryItem(historyId!);
      return res.data;
    },
    enabled: Boolean(historyId),
  });
}
