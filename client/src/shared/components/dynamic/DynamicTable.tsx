import type { ReactNode } from "react";
import type { DynamicTableColumn } from "@/shared/hooks/useUiConfig";
import { Pagination } from "@/shared/components/ui/pagination";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface DynamicTableProps<T> {
  columns: DynamicTableColumn[];
  rows: T[];
  rowKey: (row: T) => string;
  renderCell: (row: T, columnKey: string) => ReactNode;
  renderRowActions?: (row: T) => ReactNode;
  sortBy?: string;
  onSort?: (key: string) => void;
  isLoading?: boolean;
  emptyState?: ReactNode;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onRowClick?: (row: T) => void;
}

export function DynamicTable<T>({
  columns,
  rows,
  rowKey,
  renderCell,
  renderRowActions,
  sortBy,
  onSort,
  isLoading = false,
  emptyState,
  page = 1,
  totalPages = 1,
  onPageChange,
  onRowClick,
}: DynamicTableProps<T>) {
  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-11 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return <>{emptyState || null}</>;
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => col.sortable && onSort?.(col.key)}
                  className={`px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider ${
                    col.sortable ? "cursor-pointer hover:text-gray-800" : ""
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.label}
                    {col.sortable && sortBy === col.key && (
                      <span className="text-blue-600">↓</span>
                    )}
                  </span>
                </th>
              ))}
              {renderRowActions && (
                <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={() => onRowClick?.(row)}
                className={
                  onRowClick
                    ? "hover:bg-gray-50 cursor-pointer transition-colors"
                    : "hover:bg-gray-50 transition-colors"
                }
              >
                {columns.map((col) => (
                  <td key={col.key} className="px-5 py-3.5 text-sm">
                    {renderCell(row, col.key)}
                  </td>
                ))}
                {renderRowActions && (
                  <td
                    className="px-5 py-3.5 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {renderRowActions(row)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && onPageChange && (
        <div className="px-5 py-3 border-t border-gray-100 flex justify-end">
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
          />
        </div>
      )}
    </div>
  );
}
