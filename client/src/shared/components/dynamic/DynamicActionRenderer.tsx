import { Button } from "@/shared/components/ui/button";
import type { DynamicActionConfig } from "@/shared/hooks/useUiConfig";
import { resolveDynamicIcon } from "./icon-map";

interface DynamicActionRendererProps {
  actions: DynamicActionConfig[];
  onAction: (actionId: string) => void;
  size?: "sm" | "default";
}

export function DynamicActionRenderer({
  actions,
  onAction,
  size = "sm",
}: DynamicActionRendererProps) {
  if (!actions || actions.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {actions.map((act) => {
        const Icon = act.icon ? resolveDynamicIcon(act.icon) : null;
        return (
          <Button
            key={act.id}
            type="button"
            size={size}
            variant={act.variant || "default"}
            disabled={act.disabled}
            onClick={() => onAction(act.id)}
            className="gap-1.5"
          >
            {Icon && <Icon className="w-4 h-4" />}
            <span>{act.label}</span>
          </Button>
        );
      })}
    </div>
  );
}
