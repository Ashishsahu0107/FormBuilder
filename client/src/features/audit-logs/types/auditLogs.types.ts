export type AuditModule =
  | "auth"
  | "forms"
  | "form_builder"
  | "publishing"
  | "access"
  | "submissions"
  | "payments"
  | "data_transfer"
  | "team"
  | "automations"
  | "admin"
  | "security";

export interface AuditLogItem {
  _id: string;
  userId?: string;
  actorEmail?: string;
  tenantId: string;
  module: AuditModule | string;
  action: string;
  resource: string;
  resourceId?: string;
  formId?: string;
  description: string;
  status: "success" | "failure";
  severity: "info" | "warning" | "critical";
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  archived: boolean;
  createdAt: string;
}

export interface AuditLogFilters {
  page?: number;
  limit?: number;
  search?: string;
  userId?: string;
  module?: string;
  action?: string;
  formId?: string;
  status?: string;
  severity?: string;
  startDate?: string;
  endDate?: string;
  includeArchived?: boolean;
}

export interface AuditAlertsResponse {
  alerts: AuditLogItem[];
  metrics: {
    failedLogins24h: number;
    unauthorized24h: number;
    criticalAlerts7d: number;
  };
}

export interface AuditRetentionPolicy {
  retentionDays: number;
  archiveAfterDays: number;
  autoArchiveEnabled: boolean;
}
