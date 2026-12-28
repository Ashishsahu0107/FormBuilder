import {
  Skeleton,
  SkeletonCardGrid,
} from "@/shared/components/ui/skeleton";

export function TemplatesSkeleton() {
  return (
    <div className="space-y-5" aria-label="Loading templates">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-3.5 w-72 max-w-full" />
        </div>
        <Skeleton className="h-9 w-36 rounded-lg" />
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-7 w-20 rounded-full" />
          ))}
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 flex-1 max-w-md rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
      </div>

      <SkeletonCardGrid count={6} />
    </div>
  );
}
