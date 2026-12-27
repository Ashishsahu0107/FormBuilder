export type AnalyticsPeriod = "daily" | "weekly" | "monthly";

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
