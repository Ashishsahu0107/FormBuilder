import type { ReactNode } from "react";
import type { DynamicActionConfig } from "@/shared/hooks/useUiConfig";
import { DynamicActionRenderer } from "./DynamicActionRenderer";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface DynamicPageRendererProps {
  title: string;
  subtitle?: string;
  actions?: DynamicActionConfig[];
  onAction?: (actionId: string) => void;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  children: ReactNode;
}

export function DynamicPageRenderer({
  title,
  subtitle,
  actions = [],
  onAction,
  isLoading = false,
  isError = false,
  errorMessage = "Failed to load data.",
  children,
}: DynamicPageRendererProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64 rounded-lg" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
        {errorMessage}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">{title}</h2>
          {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
        </div>
        {actions.length > 0 && onAction && (
          <DynamicActionRenderer actions={actions} onAction={onAction} />
        )}
      </div>
      {children}
    </div>
  );
}
