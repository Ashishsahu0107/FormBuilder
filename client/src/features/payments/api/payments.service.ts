import api from "@/shared/api/client";
import type {
  PaymentTransaction,
  SubscriptionPlan,
  SubscriptionRecord,
} from "../types/payments.types";

export const paymentsService = {
  getPlans: () => api.get<SubscriptionPlan[]>("/admin/plans"),
  createPlan: (data: Record<string, unknown>) =>
    api.post<SubscriptionPlan>("/admin/plans", data),
  updatePlan: (id: string, data: Record<string, unknown>) =>
    api.patch<SubscriptionPlan>(`/admin/plans/${id}`, data),
  getSubscriptions: () => api.get<SubscriptionRecord[]>("/admin/subscriptions"),
  createSubscription: (data: Record<string, unknown>) =>
    api.post<SubscriptionRecord>("/admin/subscriptions", data),
  updateSubscription: (id: string, data: Record<string, unknown>) =>
    api.patch<SubscriptionRecord>(`/admin/subscriptions/${id}`, data),
  getPayments: (status?: string) =>
    api.get<PaymentTransaction[]>("/admin/payments", { params: { status } }),
  refundPayment: (id: string, amount?: number) =>
    api.post(`/admin/payments/${id}/refund`, { amount }),
  getRevenue: () => api.get("/admin/revenue"),
};
