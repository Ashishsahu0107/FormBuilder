export interface SubmissionItem {
  id: string;
  _id?: string;
  formId: string;
  formSlug: string;
  referenceNumber: string;
  data: Record<string, unknown>;
  status: "pending" | "reviewed" | "approved" | "rejected";
  isRead: boolean;
  isStarred: boolean;
  isArchived: boolean;
  submittedAt: string;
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
