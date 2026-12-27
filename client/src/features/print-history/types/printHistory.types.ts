export interface PrintHistoryEntry {
  id: string;
  formId: string;
  formName: string;
  userId: string;
  userName: string;
  actionType: "Print" | "PDF Export" | string;
  paperSize: string;
  printLayout: string;
  mode: "Blank" | "Filled" | string;
  copies: number;
  createdAt: string;
}

export interface PrintHistoryQueryParams {
  page?: number;
  limit?: number;
  formId?: string;
  actionType?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  [key: string]: unknown;
}
