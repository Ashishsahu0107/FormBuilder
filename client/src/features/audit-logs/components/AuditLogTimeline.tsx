import { AlertTriangle, Clock } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import type { AuditLogEntry } from "../types/auditLogs.types";

interface AuditLogTimelineProps {
  logs: AuditLogEntry[];
  onSelectLog: (log: AuditLogEntry) => void;
}

export function AuditLogTimeline({ logs, onSelectLog }: AuditLogTimelineProps) {
  return (
    <div className="p-6 space-y-4">
      {logs.map((log) => (
        <div
          key={log._id}
          onClick={() => onSelectLog(log)}
          className="flex gap-3 p-3 rounded-xl border border-gray-200 hover:border-blue-300 cursor-pointer transition-colors"
        >
          <div className="mt-0.5">
            {log.severity === "critical" || log.status === "failure" ? (
              <AlertTriangle className="w-4 h-4 text-red-500" />
            ) : (
              <Clock className="w-4 h-4 text-blue-600" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-900">
                  {log.action}
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {log.module || "forms"}
                </Badge>
              </div>
              <span className="text-[11px] text-gray-400">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="text-xs text-gray-600 mt-1">
              {log.description || `${log.action} on ${log.resource}`}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              Actor: {log.actorEmail || log.userId || "system"} • IP:{" "}
              {log.ipAddress || "—"}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
