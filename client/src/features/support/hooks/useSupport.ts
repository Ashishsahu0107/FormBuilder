import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supportService } from "../api/support.service";
import type { CreateSupportTicketPayload } from "../types/support.types";

export const supportQueryKeys = {
  tickets: ["support", "tickets"] as const,
};

export function useSupportTickets() {
  return useQuery({
    queryKey: supportQueryKeys.tickets,
    queryFn: () => supportService.getTickets(),
  });
}

export function useCreateSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSupportTicketPayload) =>
      supportService.createTicket(payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: supportQueryKeys.tickets });
    },
  });
}
