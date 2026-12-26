import api from "@/lib/api/client";

export interface DashboardOverview {
  totalForms: number;
  publishedForms: number;
  draftForms: number;
  archivedForms: number;
  underReviewForms: number;
  totalSubmissions: number;
  totalViews: number;
}

export interface AnalyticsPoint {
  label: string;
  submissions: number;
}

export interface TopFormStat {
  id: string;
  title: string;
  slug: string;
  status: string;
  views: number;
  submissions: number;
}

export interface DashboardAnalytics {
  period: "daily" | "weekly" | "monthly";
  series: AnalyticsPoint[];
  topForms: TopFormStat[];
}

export interface RecentFormItem {
  id: string;
  title: string;
  slug: string;
  status: string;
  views: number;
  submissionCount: number;
  updatedAt: string;
  createdAt: string;
  createdBy?: { name: string; email: string };
}

export interface ActivityItem {
  id: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  createdAt: string;
  user?: { name: string; email: string } | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  read: boolean;
  link?: string;
  createdAt: string;
}

export interface GlobalResponseItem {
  id: string;
  formId: string;
  formSlug: string;
  formTitle: string;
  referenceNumber: string;
  status: string;
  createdAt: string;
  data: Record<string, unknown>;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export const dashboardService = {
  getOverview: () =>
    api.get<{ success: boolean; data: DashboardOverview }>(
      "/dashboard/overview",
    ),

  getAnalytics: (period: "daily" | "weekly" | "monthly") =>
    api.get<{ success: boolean; data: DashboardAnalytics }>(
      "/dashboard/analytics",
      { params: { period } },
    ),

  getRecentForms: (limit = 5) =>
    api.get<{ success: boolean; data: RecentFormItem[] }>(
      "/dashboard/recent-forms",
      { params: { limit } },
    ),

  getActivities: (limit = 10) =>
    api.get<{ success: boolean; data: ActivityItem[] }>(
      "/dashboard/activities",
      { params: { limit } },
    ),

  getNotifications: () =>
    api.get<{
      success: boolean;
      data: { notifications: NotificationItem[]; unreadCount: number };
    }>("/dashboard/notifications"),

  markNotificationRead: (id: string) =>
    api.patch(`/dashboard/notifications/${id}/read`),

  markAllNotificationsRead: () =>
    api.patch("/dashboard/notifications/read-all"),

  getResponses: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }) =>
    api.get<{
      success: boolean;
      data: GlobalResponseItem[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
    }>("/dashboard/responses", { params }),

  getTeam: () =>
    api.get<{ success: boolean; data: TeamMember[] }>("/dashboard/team"),
};
