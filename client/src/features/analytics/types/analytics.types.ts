export type AnalyticsPeriod = "daily" | "weekly" | "monthly";
export type AdvancedAnalyticsPeriod = AnalyticsPeriod | "custom";

export interface AnalyticsPoint {
  label: string;
  submissions: number;
}

export interface TopFormStat {
  id: string;
  title: string;
  slug: string;
  status: string;
  views: number;
  submissions: number;
}

export interface DashboardAnalytics {
  period: AnalyticsPeriod;
  series: AnalyticsPoint[];
  topForms: TopFormStat[];
}

export interface AnalyticsFilterParams {
  formId?: string;
  period: AdvancedAnalyticsPeriod;
  startDate?: string;
  endDate?: string;
  status?: string;
}

export interface AdvancedAnalyticsSummary {
  totalViews: number;
  uniqueVisitors: number;
  totalSubmissions: number;
  completionRate: number;
  abandonmentRate: number;
  avgCompletionTimeSec: number;
}

export interface AnalyticsTrendPoint {
  label: string;
  views: number;
  submissions: number;
}

export interface FunnelStage {
  stage: string;
  count: number;
}

export interface AbandonedStepStat {
  stepIndex: number;
  stepTitle: string;
  reached: number;
  abandoned: number;
  dropOffRate: number;
}

export interface DeviceStat {
  device: string;
  count: number;
}

export interface ReferralStat {
  referrer: string;
  count: number;
}

export interface FormComparisonItem {
  id: string;
  title: string;
  slug: string;
  status: string;
  views: number;
  uniqueVisitors: number;
  submissions: number;
  completionRate: number;
  avgCompletionTimeSec: number;
}

export interface AdvancedAnalyticsData {
  period: AdvancedAnalyticsPeriod;
  summary: AdvancedAnalyticsSummary;
  trends: AnalyticsTrendPoint[];
  conversionFunnel: FunnelStage[];
  mostAbandonedSteps: AbandonedStepStat[];
  deviceBreakdown: DeviceStat[];
  referralBreakdown: ReferralStat[];
  formComparison: FormComparisonItem[];
  topPerformingForms: FormComparisonItem[];
}

export interface FieldAnalyticsItem {
  fieldId: string;
  label: string;
  type: string;
  kind: "choice" | "numeric" | "date" | "text";
  responseCount: number;
  fillRate: number;
  breakdown?: { label: string; count: number; percentage?: number }[];
  stats?: { min: number; max: number; avg: number };
  avgLength?: number;
}

export interface FormFieldAnalyticsResponse {
  formId: string;
  totalSubmissions: number;
  fields: FieldAnalyticsItem[];
}
