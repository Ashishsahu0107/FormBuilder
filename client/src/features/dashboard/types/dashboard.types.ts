export interface DashboardOverview {
  totalForms: number;
  publishedForms: number;
  draftForms: number;
  submittedForms?: number;
  archivedForms: number;
  underReviewForms: number;
  approvedForms?: number;
  rejectedForms?: number;
  totalSubmissions: number;
  totalViews: number;
}

export interface RecentFormItem {
  id: string;
  title: string;
  slug: string;
  status: string;
  views: number;
  submissionCount: number;
  updatedAt: string;
  createdAt: string;
  createdBy?: { name: string; email: string };
}

export interface ActivityItem {
  id: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  createdAt: string;
  user?: { name: string; email: string } | null;
}
