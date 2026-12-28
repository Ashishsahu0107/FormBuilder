import { GitBranch } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { WorkflowActionType } from "../types/automation.types";
import { ACTION_OPTIONS } from "./workflowBuilderConstants";

interface WorkflowLeftPaletteProps {
  name: string;
  onNameChange: (name: string) => void;
  onAddNode: (kind: "condition" | "action", actionType?: WorkflowActionType) => void;
}

export function WorkflowLeftPalette({
  name,
  onNameChange,
  onAddNode,
}: WorkflowLeftPaletteProps) {
  return (
    <div className="lg:col-span-3 space-y-3 border border-gray-200 rounded-xl p-3 bg-gray-50/70">
      <div>
        <Label className="text-[11px] font-semibold uppercase text-gray-500">
          Workflow Name
        </Label>
        <Input
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          className="mt-1 h-8 text-xs bg-white"
        />
      </div>

      <div className="pt-2 border-t border-gray-200 space-y-1.5">
        <p className="text-[11px] font-semibold uppercase text-gray-500">
          Add Logic &amp; Actions
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onAddNode("condition")}
          className="w-full justify-start h-8 text-xs gap-2 bg-amber-50/60 border-amber-200 text-amber-800 hover:bg-amber-100"
        >
          <GitBranch className="w-3.5 h-3.5" /> Condition Branch
        </Button>
        {ACTION_OPTIONS.map((act) => {
          const Icon = act.icon;
          return (
            <Button
              key={act.value}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onAddNode("action", act.value)}
              className="w-full justify-start h-8 text-xs gap-2 bg-white"
            >
              <Icon className="w-3.5 h-3.5 text-blue-600" />
              <span className="truncate">{act.label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
