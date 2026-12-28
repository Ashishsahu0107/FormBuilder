import { Skeleton } from "@/shared/components/ui/skeleton";

export function SettingsSkeleton() {
  return (
    <div className="max-w-4xl space-y-6" aria-label="Loading settings">
      <div className="flex gap-2 border-b border-gray-200 pb-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-28 rounded-lg" />
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-5">
        <div className="space-y-1.5 border-b border-gray-100 pb-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3.5 w-64" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-full rounded-lg" />
            </div>
          ))}
        </div>
        <div className="pt-2 flex justify-end">
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
