export interface WebhookItem {
  id: string;
  formId: string;
  url: string;
  events: string[];
  secretPreview?: string;
  secret?: string;
  enabled: boolean;
  createdAt: string;
}

export interface WebhookLogItem {
  id: string;
  _id?: string;
  webhookId: string;
  event: string;
  status: "pending" | "success" | "failed";
  statusCode?: number;
  attempt: number;
  createdAt: string;
}
