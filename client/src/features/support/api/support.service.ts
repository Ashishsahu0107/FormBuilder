import api from "@/shared/api/client";
import type {
  CreateSupportTicketPayload,
  SupportTicket,
} from "../types/support.types";

export const supportService = {
  getTickets: () => api.get<{ tickets: SupportTicket[] }>("/support/tickets"),
  createTicket: (payload: CreateSupportTicketPayload) =>
    api.post<SupportTicket>("/support/tickets", payload),
};
