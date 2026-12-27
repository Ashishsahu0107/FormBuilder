import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type {
  PrintHistoryEntry,
  PrintHistoryQueryParams,
} from "../types/printHistory.types";

export const printHistoryService = {
  getPrintHistory: (params: PrintHistoryQueryParams) =>
    api.get<ApiResponse<{ items: PrintHistoryEntry[]; total: number }>>(
      "/print-history",
      { params },
    ),
  getPrintHistoryItem: (historyId: string) =>
    api.get<ApiResponse<PrintHistoryEntry>>(`/print-history/${historyId}`),
  exportPrintHistoryCsv: async (params: PrintHistoryQueryParams) => {
    const res = await api.get("/print-history/export", {
      params,
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = "print-history.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};
