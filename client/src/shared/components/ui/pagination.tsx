import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/utils/cn";

interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  limit?: number;
  onPageChange: (page: number) => void;
  className?: string;
}

function getPageNumbers(current: number, total: number): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | "...")[] = [1];
  if (current > 3) pages.push("...");

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

export function Pagination({
  page,
  totalPages,
  total,
  limit = 10,
  onPageChange,
  className,
}: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const startItem = total && total > 0 ? (page - 1) * limit + 1 : 0;
  const endItem =
    total !== undefined ? Math.min(page * limit, total) : undefined;
  const pageNumbers = getPageNumbers(page, safeTotalPages);

  return (
    <div
      className={cn(
        "px-5 py-3 bg-gray-50/80 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-3",
        className,
      )}
    >
      <div className="text-xs text-gray-500">
        {total !== undefined && endItem !== undefined ? (
          <>
            Showing{" "}
            <span className="font-medium text-gray-700">{startItem}</span>
            {"–"}
            <span className="font-medium text-gray-700">{endItem}</span> of{" "}
            <span className="font-medium text-gray-700">{total}</span>
          </>
        ) : (
          <>
            Page <span className="font-medium text-gray-700">{page}</span> of{" "}
            <span className="font-medium text-gray-700">{safeTotalPages}</span>
          </>
        )}
      </div>

      <nav
        aria-label="Pagination"
        className="flex items-center gap-1.5 select-none"
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="h-8 px-2.5 text-xs gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          
        </Button>

        <div className="hidden sm:flex items-center gap-1">
          {pageNumbers.map((item, idx) =>
            item === "..." ? (
              <span
                key={`ellipsis-${idx}`}
                className="px-2 text-xs text-gray-400"
              >
                ...
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                aria-current={item === page ? "page" : undefined}
                className={cn(
                  "h-8 min-w-[32px] px-2 rounded-lg text-xs font-medium transition-colors",
                  item === page
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
                )}
              >
                {item}
              </button>
            ),
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
          className="h-8 px-2.5 text-xs gap-1"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </nav>
    </div>
  );
}
