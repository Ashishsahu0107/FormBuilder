export interface QrSettings {
  enabled: boolean;
  publicUrl?: string;
  directUrl?: string;
  token?: string;
  qrToken?: string;
  svg?: string;
  scanCount?: number;
  views?: number;
  responseCount?: number;
  scanConversionRate?: number;
  overallConversionRate?: number;
  lastScannedAt?: string | null;
  fgColor?: string;
  bgColor?: string;
  size?: number;
  logoUrl?: string;
  posterTitle?: string;
  posterSubtitle?: string;
}

export interface UpdateQrSettingsPayload {
  enabled?: boolean;
  regenerate?: boolean;
  fgColor?: string;
  bgColor?: string;
  size?: number;
  logoUrl?: string;
  posterTitle?: string;
  posterSubtitle?: string;
}

export type QrDownloadFormat = "png" | "svg" | "pdf" | "poster";
