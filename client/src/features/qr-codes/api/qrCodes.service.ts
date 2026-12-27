import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type {
  QrDownloadFormat,
  QrSettings,
  UpdateQrSettingsPayload,
} from "../types/qrCodes.types";

export const qrCodesService = {
  getQrSettings: (formId: string) =>
    api.get<ApiResponse<QrSettings>>(`/forms/${formId}/qr`),
  updateQrSettings: (formId: string, payload: UpdateQrSettingsPayload) =>
    api.patch<ApiResponse<QrSettings>>(`/forms/${formId}/qr`, payload),
  downloadQr: async (
    formId: string,
    format: QrDownloadFormat,
    filename: string,
  ) => {
    const res = await api.get(`/forms/${formId}/qr/download?format=${format}`, {
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};
