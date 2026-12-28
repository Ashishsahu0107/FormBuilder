import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type {
  CreateSupportTicketPayload,
  SupportTicket,
} from "../types/support.types";

export const supportService = {
  getTickets: () =>
    api.get<ApiResponse<SupportTicket[]>>("/support/tickets"),
  createTicket: (payload: Omit<CreateSupportTicketPayload, "category"> & { category?: string }) =>
    api.post<ApiResponse<SupportTicket>>("/support/tickets", payload),
};
