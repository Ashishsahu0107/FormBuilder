import { Skeleton } from "@/shared/components/ui/skeleton";

export function FormDesignerSkeleton() {
  return (
    <div
      className="flex flex-col h-screen bg-gray-100 overflow-hidden"
      aria-label="Loading form designer"
    >
      <header className="h-14 bg-white border-b border-gray-200 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-24 rounded-md" />
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Left Theme Sidebar */}
        <aside className="hidden md:flex w-80 bg-white border-r border-gray-200 p-4 flex-col gap-4 shrink-0">
          <div className="grid grid-cols-3 gap-1.5">
            <Skeleton className="h-8 rounded-md" />
            <Skeleton className="h-8 rounded-md" />
            <Skeleton className="h-8 rounded-md" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-lg" />
            ))}
          </div>
          <div className="space-y-3 pt-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full rounded-md" />
            ))}
          </div>
        </aside>

        {/* Center Live Theme Preview */}
        <main className="flex-1 p-6 sm:p-10 flex justify-center overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-gray-200 shadow-sm p-8 space-y-5 h-fit">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-4 w-80 max-w-full" />
            <div className="space-y-4 pt-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-10 w-full rounded-md" />
                </div>
              ))}
            </div>
            <Skeleton className="h-10 w-32 rounded-lg" />
          </div>
        </main>
      </div>
    </div>
  );
}
