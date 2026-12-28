import type { ReactNode } from "react";
import type { DynamicNavItem } from "@/shared/hooks/useUiConfig";
import { DynamicNavigation } from "./DynamicNavigation";

interface DynamicSidebarProps {
  header: ReactNode;
  topAction?: ReactNode;
  items: DynamicNavItem[];
  footer?: ReactNode;
  isLoading?: boolean;
  onNavigate?: () => void;
  variant?: "default" | "compact";
  bgClassName?: string;
  activeClassName?: string;
  inactiveClassName?: string;
}

export function DynamicSidebar({
  header,
  topAction,
  items,
  footer,
  isLoading = false,
  onNavigate,
  variant = "default",
  bgClassName = "bg-slate-900 text-slate-200",
  activeClassName,
  inactiveClassName,
}: DynamicSidebarProps) {
  return (
    <div className={`flex flex-col h-full ${bgClassName}`}>
      {header}
      {topAction}
      <nav className="flex-1 px-3 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-2 py-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div
                key={i}
                className="h-9 rounded-lg bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <DynamicNavigation
            items={items}
            onNavigate={onNavigate}
            variant={variant}
            activeClassName={activeClassName}
            inactiveClassName={inactiveClassName}
          />
        )}
      </nav>
      {footer}
    </div>
  );
}
