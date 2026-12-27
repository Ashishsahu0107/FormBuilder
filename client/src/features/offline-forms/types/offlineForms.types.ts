export type OfflineSyncStatus = "pending" | "synced" | "failed";

export interface OfflineSubmissionRecord {
  id: string;
  formId: string;
  publicId?: string;
  data: Record<string, unknown>;
  status: OfflineSyncStatus;
  retryCount: number;
  lastError?: string;
  createdAt: string;
  syncedAt?: string;
}
