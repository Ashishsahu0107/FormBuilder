export interface AdminOverviewStats {
  totalUsers: number;
  activeUsers: number;
  totalWorkspaces: number;
  totalForms: number;
  publishedForms: number;
  totalSubmissions: number;
  activeSubscriptions: number;
  mrr: number;
  totalRevenue: number;
  cancelledSubscriptions: number;
}

export interface AuditLogEntry {
  id: string;
  actorId?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  createdAt: string;
}
