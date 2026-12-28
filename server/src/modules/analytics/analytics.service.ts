import { z } from "zod";
import { Form } from "@/models/Form.model";
import { Submission } from "@/models/Submission.model";
import { FormAnalyticsEvent } from "@/models/FormAnalyticsEvent.model";

export function getFormScopeQuery(
  user: { id: string; role: string },
  formId?: string,
) {
  const query: Record<string, unknown> = { deletedAt: null };
  if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
    query.createdBy = user.id;
  }
  if (formId && formId !== "ALL") {
    query._id = formId;
  }
  return query;
}

export const overviewQuerySchema = z.object({
  formId: z.string().optional(),
  period: z.enum(["daily", "weekly", "monthly", "custom"]).default("daily"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z
    .enum(["ALL", "pending", "reviewed", "approved", "rejected"])
    .default("ALL"),
});

export function resolveDateWindow(
  period: "daily" | "weekly" | "monthly" | "custom",
  startDateRaw?: string,
  endDateRaw?: string,
): { start: Date; end: Date; dateFormat: string } {
  const now = new Date();
  const end = endDateRaw ? new Date(endDateRaw) : now;
  const validEnd = Number.isNaN(end.getTime()) ? now : end;

  if (period === "custom" && startDateRaw) {
    const start = new Date(startDateRaw);
    if (!Number.isNaN(start.getTime())) {
      const diffDays = Math.ceil(
        (validEnd.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
      );
      return {
        start,
        end: validEnd,
        dateFormat: diffDays > 90 ? "%Y-%m" : "%Y-%m-%d",
      };
    }
  }

  const start = new Date(validEnd);
  if (period === "weekly") {
    start.setDate(validEnd.getDate() - 84);
    return { start, end: validEnd, dateFormat: "%Y-W%V" };
  }
  if (period === "monthly") {
    start.setMonth(validEnd.getDate() > 0 ? validEnd.getMonth() - 11 : 0);
    start.setDate(1);
    return { start, end: validEnd, dateFormat: "%Y-%m" };
  }
  start.setDate(validEnd.getDate() - 14);
  return { start, end: validEnd, dateFormat: "%Y-%m-%d" };
}

export async function computeOverviewAnalytics(
  user: { id: string; role: string },
  params: z.infer<typeof overviewQuerySchema>,
) {
  const scope = getFormScopeQuery(user, params.formId);
  const forms = await Form.find(scope)
    .select("_id title slug status views responseCount")
    .lean();

  const formIds = forms.map((f) => String(f._id));
  if (formIds.length === 0) {
    return {
      period: params.period,
      summary: {
        totalViews: 0,
        uniqueVisitors: 0,
        totalSubmissions: 0,
        completionRate: 0,
        abandonmentRate: 0,
        avgCompletionTimeSec: 0,
      },
      trends: [],
      conversionFunnel: [],
      mostAbandonedSteps: [],
      deviceBreakdown: [],
      referralBreakdown: [],
      formComparison: [],
      topPerformingForms: [],
    };
  }

  const { start, end, dateFormat } = resolveDateWindow(
    params.period,
    params.startDate,
    params.endDate,
  );

  const subMatch: Record<string, unknown> = {
    formId: { $in: formIds },
    createdAt: { $gte: start, $lte: end },
  };
  if (params.status !== "ALL") {
    subMatch.status = params.status;
  }

  const eventMatch: Record<string, unknown> = {
    formId: { $in: formIds },
    createdAt: { $gte: start, $lte: end },
  };

  const [
    totalSubmissions,
    uniqueVisitorsList,
    eventViewsCount,
    avgDurationAgg,
    subSeriesAgg,
    viewSeriesAgg,
    deviceAgg,
    referralAgg,
    stepAgg,
    abandonAgg,
    perFormSubAgg,
    perFormEventAgg,
  ] = await Promise.all([
    Submission.countDocuments(subMatch),
    FormAnalyticsEvent.distinct("visitorHash", {
      ...eventMatch,
      eventType: "view",
    }),
    FormAnalyticsEvent.countDocuments({ ...eventMatch, eventType: "view" }),
    FormAnalyticsEvent.aggregate([
      {
        $match: {
          ...eventMatch,
          eventType: "submit",
          durationMs: { $gt: 0 },
        },
      },
      { $group: { _id: null, avgMs: { $avg: "$durationMs" } } },
    ]),
    Submission.aggregate([
      { $match: subMatch },
      {
        $group: {
          _id: { $dateToString: { format: dateFormat, date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    FormAnalyticsEvent.aggregate([
      { $match: { ...eventMatch, eventType: "view" } },
      {
        $group: {
          _id: { $dateToString: { format: dateFormat, date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    FormAnalyticsEvent.aggregate([
      { $match: { ...eventMatch, eventType: "view" } },
      { $group: { _id: "$device", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    FormAnalyticsEvent.aggregate([
      { $match: { ...eventMatch, eventType: "view" } },
      { $group: { _id: "$referrer", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    FormAnalyticsEvent.aggregate([
      { $match: { ...eventMatch, eventType: "step" } },
      {
        $group: {
          _id: { stepIndex: "$stepIndex", stepTitle: "$stepTitle" },
          reached: { $sum: 1 },
        },
      },
    ]),
    FormAnalyticsEvent.aggregate([
      { $match: { ...eventMatch, eventType: "abandon" } },
      {
        $group: {
          _id: { stepIndex: "$stepIndex", stepTitle: "$stepTitle" },
          abandoned: { $sum: 1 },
        },
      },
    ]),
    Submission.aggregate([
      { $match: subMatch },
      { $group: { _id: "$formId", submissions: { $sum: 1 } } },
    ]),
    FormAnalyticsEvent.aggregate([
      { $match: eventMatch },
      {
        $group: {
          _id: "$formId",
          views: {
            $sum: { $cond: [{ $eq: ["$eventType", "view"] }, 1, 0] },
          },
          visitors: { $addToSet: "$visitorHash" },
          avgMs: {
            $avg: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$eventType", "submit"] },
                    { $gt: ["$durationMs", 0] },
                  ],
                },
                "$durationMs",
                null,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const legacyViewsSum = forms.reduce((acc, f) => acc + (f.views || 0), 0);
  const totalViews =
    params.period === "custom"
      ? eventViewsCount
      : Math.max(eventViewsCount, legacyViewsSum);
  const uniqueVisitors = uniqueVisitorsList.length;

  const completionRate =
    totalViews > 0
      ? Math.min(100, Math.round((totalSubmissions / totalViews) * 1000) / 10)
      : 0;
  const abandonmentRate =
    totalViews > 0 ? Math.max(0, Math.round((100 - completionRate) * 10) / 10) : 0;
  const avgCompletionTimeSec = avgDurationAgg[0]?.avgMs
    ? Math.round((avgDurationAgg[0].avgMs / 1000) * 10) / 10
    : 0;

  const trendMap = new Map<
    string,
    { label: string; views: number; submissions: number }
  >();
  for (const v of viewSeriesAgg) {
    trendMap.set(v._id, { label: v._id, views: v.count, submissions: 0 });
  }
  for (const s of subSeriesAgg) {
    const existing = trendMap.get(s._id) || {
      label: s._id,
      views: 0,
      submissions: 0,
    };
    existing.submissions = s.count;
    trendMap.set(s._id, existing);
  }
  const trends = Array.from(trendMap.values()).sort((a, b) =>
    a.label.localeCompare(b.label),
  );

  const abandonMap = new Map<string, number>();
  for (const a of abandonAgg) {
    const key = `${a._id.stepIndex ?? 0}:${a._id.stepTitle || ""}`;
    abandonMap.set(key, a.abandoned);
  }
  const stepKeys = new Map<
    string,
    { stepIndex: number; stepTitle: string; reached: number; abandoned: number }
  >();
  for (const s of stepAgg) {
    const idx = s._id.stepIndex ?? 0;
    const title = s._id.stepTitle || `Step ${idx + 1}`;
    const key = `${idx}:${title}`;
    stepKeys.set(key, {
      stepIndex: idx,
      stepTitle: title,
      reached: s.reached,
      abandoned: abandonMap.get(key) || 0,
    });
  }
  for (const a of abandonAgg) {
    const idx = a._id.stepIndex ?? 0;
    const title = a._id.stepTitle || `Step ${idx + 1}`;
    const key = `${idx}:${title}`;
    if (!stepKeys.has(key)) {
      stepKeys.set(key, {
        stepIndex: idx,
        stepTitle: title,
        reached: a.abandoned,
        abandoned: a.abandoned,
      });
    }
  }
  const mostAbandonedSteps = Array.from(stepKeys.values())
    .map((s) => ({
      ...s,
      dropOffRate:
        s.reached > 0
          ? Math.min(100, Math.round((s.abandoned / s.reached) * 1000) / 10)
          : 0,
    }))
    .sort((a, b) => b.abandoned - a.abandoned);

  const startedCount =
    stepKeys.size > 0
      ? Math.max(
          totalSubmissions,
          ...Array.from(stepKeys.values()).map((s) => s.reached),
        )
      : Math.max(totalSubmissions, uniqueVisitors);
  const conversionFunnel = [
    { stage: "Form Views", count: totalViews },
    {
      stage: "Started Form",
      count: Math.min(totalViews || startedCount, startedCount),
    },
    { stage: "Submitted", count: totalSubmissions },
  ];

  const subByForm = new Map<string, number>(
    perFormSubAgg.map((r: any) => [String(r._id), r.submissions]),
  );
  const eventByForm = new Map<string, any>(
    perFormEventAgg.map((r: any) => [String(r._id), r]),
  );

  const formComparison = forms
    .map((f) => {
      const fId = String(f._id);
      const ev = eventByForm.get(fId);
      const views = Math.max(ev?.views || 0, f.views || 0);
      const subs = subByForm.get(fId) ?? 0;
      const visitors = ev?.visitors ? ev.visitors.length : 0;
      const compRate =
        views > 0 ? Math.min(100, Math.round((subs / views) * 1000) / 10) : 0;
      const avgTime = ev?.avgMs ? Math.round((ev.avgMs / 1000) * 10) / 10 : 0;
      return {
        id: fId,
        title: f.title,
        slug: f.slug,
        status: f.status,
        views,
        uniqueVisitors: visitors,
        submissions: subs,
        completionRate: compRate,
        avgCompletionTimeSec: avgTime,
      };
    })
    .sort((a, b) => b.submissions - a.submissions || b.views - a.views);

  return {
    period: params.period,
    summary: {
      totalViews,
      uniqueVisitors,
      totalSubmissions,
      completionRate,
      abandonmentRate,
      avgCompletionTimeSec,
    },
    trends,
    conversionFunnel,
    mostAbandonedSteps,
    deviceBreakdown: deviceAgg.map((d: any) => ({
      device: d._id || "desktop",
      count: d.count,
    })),
    referralBreakdown: referralAgg.map((r: any) => ({
      referrer: r._id || "direct",
      count: r.count,
    })),
    formComparison,
    topPerformingForms: formComparison.slice(0, 5),
  };
}
