import { NavLink } from "react-router-dom";
import type { DynamicNavItem } from "@/shared/hooks/useUiConfig";
import { resolveDynamicIcon } from "./icon-map";

interface DynamicNavigationProps {
  items: DynamicNavItem[];
  onNavigate?: () => void;
  variant?: "default" | "compact";
  activeClassName?: string;
  inactiveClassName?: string;
}

export function DynamicNavigation({
  items,
  onNavigate,
  variant = "default",
  activeClassName = "bg-slate-800 text-white",
  inactiveClassName = "text-slate-400 hover:text-white hover:bg-slate-800/60",
}: DynamicNavigationProps) {
  const padClass = variant === "compact" ? "py-2 text-xs" : "py-2.5 text-sm";

  return (
    <div className="space-y-1">
      {items.map((item) => {
        const Icon = resolveDynamicIcon(item.icon);
        return (
          <NavLink
            key={item.id || item.route}
            to={item.route}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center justify-between gap-3 px-3 ${padClass} rounded-lg font-medium transition-colors ${
                isActive ? activeClassName : inactiveClassName
              }`
            }
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {item.badge && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-600/20 text-blue-300">
                {item.badge}
              </span>
            )}
          </NavLink>
        );
      })}
    </div>
  );
}
