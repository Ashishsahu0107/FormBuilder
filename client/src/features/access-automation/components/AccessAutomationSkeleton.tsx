import {
  Skeleton,
  SkeletonTable,
} from "@/shared/components/ui/skeleton";

export function QrPanelSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
      <div className="flex flex-col items-center justify-center p-6 bg-gray-50 rounded-xl border border-gray-200">
        <Skeleton className="w-52 h-52 rounded-lg" />
        <Skeleton className="h-3 w-48 mt-3" />
      </div>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3 w-56" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function SettingsTabSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 max-w-2xl">
      <Skeleton className="h-5 w-44" />
      <Skeleton className="h-3.5 w-72 max-w-full" />
      <div className="space-y-3 pt-2">
        <Skeleton className="h-9 w-full rounded-lg" />
        <Skeleton className="h-9 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
      </div>
      <Skeleton className="h-9 w-32 rounded-lg" />
    </div>
  );
}

export function AccessAutomationSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading form access and automation">
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-52" />
          <Skeleton className="h-3.5 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-64 rounded-lg" />
      </div>
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-gray-200">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-28 rounded-lg" />
        ))}
      </div>
      <QrPanelSkeleton />
    </div>
  );
}

export function PrintHistoryTabSkeleton() {
  return <SkeletonTable columns={6} rows={6} />;
}
