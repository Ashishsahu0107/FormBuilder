import { Badge } from "@/shared/components/ui/badge";
import type { WorkflowExecutionItem } from "../types/automation.types";

interface WorkflowExecutionLogsProps {
  executions: WorkflowExecutionItem[];
}

export function WorkflowExecutionLogs({
  executions,
}: WorkflowExecutionLogsProps) {
  return (
    <div className="space-y-2 max-h-[420px] overflow-y-auto">
      {executions.length === 0 ? (
        <p className="text-xs text-gray-400 text-center py-10">
          No workflow executions recorded yet.
        </p>
      ) : (
        executions.map((ex) => (
          <div
            key={ex.id}
            className="p-3 rounded-lg border border-gray-200 bg-gray-50/70 space-y-1.5 text-xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-gray-900">
                  {ex.workflowName}
                </span>
                <Badge
                  variant={ex.status === "success" ? "default" : "destructive"}
                  className="text-[10px] uppercase"
                >
                  {ex.status}
                </Badge>
                {ex.isTest && (
                  <Badge variant="outline" className="text-[10px]">
                    TEST
                  </Badge>
                )}
              </div>
              <span className="text-[11px] text-gray-400">
                Attempts: {ex.attempts}/{ex.maxAttempts} •{" "}
                {new Date(ex.createdAt).toLocaleString()}
              </span>
            </div>
            {ex.error && <p className="text-[11px] text-red-600">{ex.error}</p>}
            {Array.isArray(ex.stepLogs) && ex.stepLogs.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ex.stepLogs.map((sl, i) => (
                  <span
                    key={i}
                    className={`text-[10px] px-2 py-0.5 rounded border ${
                      sl.status === "success"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-red-50 text-red-700 border-red-200"
                    }`}
                  >
                    {sl.label}: {sl.message}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
