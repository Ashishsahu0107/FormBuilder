import api from "@/shared/api/client";

export const adminService = {
  getOverview: () => api.get("/admin/overview"),

  // Users
  getUsers: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    role?: string;
    status?: string;
  }) => api.get("/admin/users", { params }),
  getUserById: (id: string) => api.get(`/admin/users/${id}`),
  updateUser: (id: string, data: any) => api.patch(`/admin/users/${id}`, data),
  deleteUser: (id: string) => api.delete(`/admin/users/${id}`),

  // Workspaces
  getWorkspaces: (search?: string) =>
    api.get("/admin/workspaces", { params: { search } }),
  updateWorkspaceStatus: (id: string, status: "active" | "suspended") =>
    api.patch(`/admin/workspaces/${id}/status`, { status }),

  // Forms
  getForms: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }) => api.get("/admin/forms", { params }),
  updateFormStatus: (
    id: string,
    data: { isSuspended?: boolean; isReported?: boolean },
  ) => api.patch(`/admin/forms/${id}/status`, data),

  // Plans
  getPlans: () => api.get("/admin/plans"),
  createPlan: (data: any) => api.post("/admin/plans", data),
  updatePlan: (id: string, data: any) => api.patch(`/admin/plans/${id}`, data),

  // Subscriptions
  getSubscriptions: () => api.get("/admin/subscriptions"),
  createSubscription: (data: any) => api.post("/admin/subscriptions", data),
  updateSubscription: (id: string, data: any) =>
    api.patch(`/admin/subscriptions/${id}`, data),

  // Payments & Revenue
  getPayments: (status?: string) =>
    api.get("/admin/payments", { params: { status } }),
  refundPayment: (id: string, amount?: number) =>
    api.post(`/admin/payments/${id}/refund`, { amount }),
  getRevenue: () => api.get("/admin/revenue"),

  // Templates
  getTemplates: () => api.get("/admin/templates"),
  updateTemplate: (id: string, data: any) =>
    api.patch(`/admin/templates/${id}`, data),

  // Support & Announcements
  getTickets: () => api.get("/admin/tickets"),
  updateTicket: (id: string, data: any) =>
    api.patch(`/admin/tickets/${id}`, data),
  respondToTicket: (id: string, message: string) =>
    api.post(`/admin/tickets/${id}/respond`, { message }),
  sendAnnouncement: (title: string, message: string) =>
    api.post("/admin/announcements", { title, message }),

  // Audit Logs & Settings
  getAuditLogs: (params?: { page?: number; limit?: number; action?: string }) =>
    api.get("/admin/audit-logs", { params }),
  getSettings: () => api.get("/admin/settings"),
  updateSettings: (data: any) => api.patch("/admin/settings", data),
};
