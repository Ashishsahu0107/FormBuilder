import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { paymentsService } from "../api/payments.service";

export const paymentsQueryKeys = {
  plans: ["payments", "plans"] as const,
  subscriptions: ["payments", "subscriptions"] as const,
  transactions: (status?: string) =>
    ["payments", "transactions", status] as const,
  revenue: ["payments", "revenue"] as const,
};

export function usePlans() {
  return useQuery({
    queryKey: paymentsQueryKeys.plans,
    queryFn: () => paymentsService.getPlans().then((r) => r.data),
  });
}

export function useSubscriptions() {
  return useQuery({
    queryKey: paymentsQueryKeys.subscriptions,
    queryFn: () => paymentsService.getSubscriptions().then((r) => r.data),
  });
}

export function usePayments(status?: string) {
  return useQuery({
    queryKey: paymentsQueryKeys.transactions(status),
    queryFn: () => paymentsService.getPayments(status).then((r) => r.data),
  });
}

export function useRevenue() {
  return useQuery({
    queryKey: paymentsQueryKeys.revenue,
    queryFn: () => paymentsService.getRevenue().then((r) => r.data),
  });
}

export function useRefundPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, amount }: { id: string; amount?: number }) =>
      paymentsService.refundPayment(id, amount).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
    },
  });
}
