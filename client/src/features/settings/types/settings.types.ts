export interface FormAccessSettings {
  status?: string;
  expiryMode?: "never" | "date" | "duration";
  expiresAt?: string | null;
  closedMessage?: string;
  expirySettings?: {
    mode?: string;
    customHours?: number;
    durationValue?: number;
    durationUnit?: string;
    expiresAt?: string | null;
    closedMessage?: string;
  };
  duplicatePrevention?: {
    mode?: "none" | "email" | "mobile" | "both";
    message?: string;
    requireVerification?: boolean;
  };
  offlineEnabled?: boolean;
  [key: string]: unknown;
}

export interface ReopenFormPayload {
  extendHours?: number;
  expiresAt?: string;
}

export interface FormSchedule {
  id: string;
  formId: string;
  openAt?: string | null;
  closeAt?: string | null;
  timezone: string;
  status?: string;
}
