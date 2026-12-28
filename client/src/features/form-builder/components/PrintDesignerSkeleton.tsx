import { Skeleton } from "@/shared/components/ui/skeleton";

export function PrintDesignerSkeleton() {
  return (
    <div
      className="flex flex-col h-screen bg-gray-100 overflow-hidden"
      aria-label="Loading print designer"
    >
      <header className="h-14 bg-white border-b border-gray-200 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-5 w-48" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-24 rounded-md" />
          <Skeleton className="h-8 w-24 rounded-md" />
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Left Page Setup Panel */}
        <aside className="hidden md:flex w-72 bg-white border-r border-gray-200 p-4 flex-col gap-3 shrink-0">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-full rounded-md" />
            </div>
          ))}
        </aside>

        {/* Center A4 Paper Sheet */}
        <main className="flex-1 p-6 sm:p-10 flex justify-center overflow-y-auto">
          <div className="w-full max-w-[740px] min-h-[820px] bg-white shadow-md border border-gray-200 p-10 space-y-6">
            <div className="flex items-center justify-between border-b border-gray-200 pb-4">
              <Skeleton className="h-6 w-52" />
              <Skeleton className="h-4 w-24" />
            </div>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-8 w-full rounded-none" />
              </div>
            ))}
          </div>
        </main>

        {/* Right Print Field Properties */}
        <aside className="hidden lg:flex w-72 bg-white border-l border-gray-200 p-4 flex-col gap-3 shrink-0">
          <Skeleton className="h-5 w-40" />
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-full rounded-md" />
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}
