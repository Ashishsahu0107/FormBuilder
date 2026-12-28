import {
  Skeleton,
  SkeletonChartCard,
  SkeletonStatCard,
  SkeletonTable,
} from "@/shared/components/ui/skeleton";

export function AnalyticsSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading analytics">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SkeletonChartCard heightClass="h-64" />
        <SkeletonChartCard heightClass="h-64" />
      </div>

      <div className="space-y-3">
        <Skeleton className="h-5 w-40" />
        <SkeletonTable columns={4} rows={5} />
      </div>
    </div>
  );
}
