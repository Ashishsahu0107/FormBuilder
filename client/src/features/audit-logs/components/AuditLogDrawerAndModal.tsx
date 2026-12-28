import { X } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Drawer } from "@/shared/components/ui/drawer";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { AuditLogEntry } from "../types/auditLogs.types";

interface AuditLogDrawerAndModalProps {
  selectedLog: AuditLogEntry | null;
  onCloseDrawer: () => void;
  retentionOpen: boolean;
  onRetentionOpenChange: (open: boolean) => void;
  retentionDays: number;
  onRetentionDaysChange: (v: number) => void;
  archiveAfterDays: number;
  onArchiveAfterDaysChange: (v: number) => void;
  autoArchiveEnabled: boolean;
  onAutoArchiveEnabledChange: (v: boolean) => void;
  isArchiving: boolean;
  isUpdatingRetention: boolean;
  onArchiveLogs: () => void;
  onUpdateRetention: (payload: {
    retentionDays: number;
    archiveAfterDays: number;
    autoArchiveEnabled: boolean;
  }) => Promise<unknown>;
}

export function AuditLogDrawerAndModal({
  selectedLog,
  onCloseDrawer,
  retentionOpen,
  onRetentionOpenChange,
  retentionDays,
  onRetentionDaysChange,
  archiveAfterDays,
  onArchiveAfterDaysChange,
  autoArchiveEnabled,
  onAutoArchiveEnabledChange,
  isArchiving,
  isUpdatingRetention,
  onArchiveLogs,
  onUpdateRetention,
}: AuditLogDrawerAndModalProps) {
  return (
    <>
      <Drawer
        open={!!selectedLog}
        onClose={onCloseDrawer}
        className="w-full sm:max-w-lg bg-white p-0 flex flex-col"
        ariaLabel="Activity Details"
      >
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900">
            Activity Details
          </h2>
          <button
            type="button"
            onClick={onCloseDrawer}
            className="p-1 text-gray-400 hover:text-gray-700 rounded"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {selectedLog && (
          <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{selectedLog.module}</Badge>
              <Badge
                variant={
                  selectedLog.status === "failure"
                    ? "destructive"
                    : "secondary"
                }
              >
                {selectedLog.status}
              </Badge>
              <Badge variant="outline">{selectedLog.severity}</Badge>
            </div>

            <div>
              <p className="text-[11px] text-gray-400 uppercase font-semibold">
                Action
              </p>
              <p className="text-sm font-bold text-gray-900 mt-0.5">
                {selectedLog.action}
              </p>
              <p className="text-gray-600 mt-1">{selectedLog.description}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-gray-50 border border-gray-200">
              <div>
                <span className="text-gray-400 block">Actor</span>
                <span className="font-mono text-gray-800 break-all">
                  {selectedLog.actorEmail || selectedLog.userId || "system"}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block">Tenant ID</span>
                <span className="font-mono text-gray-800">
                  {selectedLog.tenantId}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block">Resource</span>
                <span className="font-mono text-gray-800">
                  {selectedLog.resource} ({selectedLog.resourceId || "—"})
                </span>
              </div>
              <div>
                <span className="text-gray-400 block">IP Address</span>
                <span className="font-mono text-gray-800">
                  {selectedLog.ipAddress || "—"}
                </span>
              </div>
            </div>

            {(selectedLog.before || selectedLog.after) && (
              <div className="space-y-2">
                <p className="text-[11px] text-gray-400 uppercase font-semibold">
                  Before vs After Changes
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-red-50/50 border border-red-200">
                    <p className="text-[10px] font-bold text-red-700 mb-1">
                      BEFORE
                    </p>
                    <pre className="text-[11px] text-gray-800 overflow-x-auto whitespace-pre-wrap">
                      {JSON.stringify(selectedLog.before || {}, null, 2)}
                    </pre>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-50/50 border border-emerald-200">
                    <p className="text-[10px] font-bold text-emerald-700 mb-1">
                      AFTER
                    </p>
                    <pre className="text-[11px] text-gray-800 overflow-x-auto whitespace-pre-wrap">
                      {JSON.stringify(selectedLog.after || {}, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {selectedLog.details && (
              <div>
                <p className="text-[11px] text-gray-400 uppercase font-semibold mb-1">
                  Metadata
                </p>
                <pre className="p-2.5 rounded-lg bg-gray-50 border border-gray-200 text-[11px] overflow-x-auto whitespace-pre-wrap">
                  {JSON.stringify(selectedLog.details, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <Dialog open={retentionOpen} onOpenChange={onRetentionOpenChange}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Audit Log Retention &amp; Archival Policy
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onUpdateRetention({
                retentionDays,
                archiveAfterDays,
                autoArchiveEnabled,
              });
              onRetentionOpenChange(false);
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <Label className="text-xs">Total Retention Days</Label>
              <Input
                type="number"
                min={30}
                max={3650}
                value={retentionDays}
                onChange={(e) => onRetentionDaysChange(Number(e.target.value))}
                className="mt-1 h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">Archive Logs Older Than (Days)</Label>
              <Input
                type="number"
                min={7}
                max={1825}
                value={archiveAfterDays}
                onChange={(e) =>
                  onArchiveAfterDaysChange(Number(e.target.value))
                }
                className="mt-1 h-8 text-xs"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoArchiveEnabled}
                onChange={(e) => onAutoArchiveEnabledChange(e.target.checked)}
              />
              Enable automatic scheduled archival
            </label>
            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isArchiving}
                onClick={onArchiveLogs}
              >
                {isArchiving ? "Archiving..." : "Archive Old Logs Now"}
              </Button>
              <Button type="submit" size="sm" disabled={isUpdatingRetention}>
                {isUpdatingRetention ? "Saving..." : "Save Policy"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
