export interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in_progress" | "resolved" | "closed";
  message: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateSupportTicketPayload {
  subject: string;
  category: string;
  priority: "low" | "medium" | "high" | "urgent";
  message: string;
}
