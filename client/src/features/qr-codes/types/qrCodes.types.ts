export interface QrSettings {
  enabled: boolean;
  publicUrl?: string;
  qrToken?: string;
  svg?: string;
  scanCount?: number;
  lastScannedAt?: string;
}

export interface UpdateQrSettingsPayload {
  enabled?: boolean;
  regenerate?: boolean;
}

export type QrDownloadFormat = "png" | "svg" | "pdf";
