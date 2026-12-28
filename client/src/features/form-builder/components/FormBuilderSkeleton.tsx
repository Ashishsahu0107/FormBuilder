import { Skeleton } from "@/shared/components/ui/skeleton";

export function FormBuilderSkeleton() {
  return (
    <div
      className="flex flex-col h-screen bg-gray-100 overflow-hidden"
      aria-label="Loading form builder"
    >
      {/* Top Toolbar */}
      <header className="h-14 bg-white border-b border-gray-200 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <div className="hidden md:flex items-center gap-2">
          <Skeleton className="h-8 w-8 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-md" />
          <Skeleton className="h-8 w-20 rounded-md" />
          <Skeleton className="h-8 w-24 rounded-md" />
          <Skeleton className="h-8 w-20 rounded-md" />
        </div>
      </header>

      {/* 3-Panel Editor */}
      <div className="flex flex-1 min-h-0">
        {/* Left Field Library Sidebar */}
        <aside className="hidden md:flex w-64 bg-white border-r border-gray-200 p-3 flex-col gap-3 shrink-0">
          <Skeleton className="h-8 w-full rounded-lg" />
          <div className="grid grid-cols-2 gap-2 pt-1">
            {Array.from({ length: 12 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        </aside>

        {/* Center Paper Canvas */}
        <main className="flex-1 overflow-y-auto p-6 sm:p-10 flex justify-center">
          <div className="w-full max-w-[794px] bg-white rounded-xl border border-gray-200 shadow-sm p-8 space-y-6 h-fit">
            <div className="space-y-2 border-b border-gray-100 pb-4">
              <Skeleton className="h-7 w-64" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-lg border border-gray-200 p-4 space-y-2.5"
              >
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
            ))}
          </div>
        </main>

        {/* Right Properties Panel */}
        <aside className="hidden lg:flex w-80 bg-white border-l border-gray-200 p-4 flex-col gap-4 shrink-0">
          <div className="grid grid-cols-2 gap-2">
            <Skeleton className="h-8 rounded-md" />
            <Skeleton className="h-8 rounded-md" />
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <Skeleton className="h-7 rounded-md" />
            <Skeleton className="h-7 rounded-md" />
            <Skeleton className="h-7 rounded-md" />
            <Skeleton className="h-7 rounded-md" />
          </div>
          <div className="space-y-3 pt-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-8 w-full rounded-md" />
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
