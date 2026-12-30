import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { AlertCircle, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { webhooksService } from "@/features/webhooks/api/webhooks.service";
import { settingsService } from "@/features/settings/api/settings.service";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";

const WEBHOOK_EVENTS = [
  "form.submission.created",
  "form.submission.updated",
  "form.submission.deleted",
  "form.published",
  "form.closed",
  "form.expired",
  "form.scheduled.opened",
  "form.scheduled.closed",
];

export function WebhooksPanel({ formId }: { formId: string }) {
  const { data: whRes, refetch: refetchWh } = useQuery({
    queryKey: ["webhooks-panel", formId],
    queryFn: () => webhooksService.getAll(formId),
  });
  const { data: logRes, refetch: refetchLogs } = useQuery({
    queryKey: ["webhook-logs-panel", formId],
    queryFn: () => webhooksService.getLogs(formId),
  });

  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>([
    "form.submission.created",
  ]);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const webhooks = whRes?.data?.data || [];
  const logs = logRes?.data?.data || [];

  const handleCreate = async () => {
    if (!url.trim()) return;
    setSaving(true);
    try {
      const res = await webhooksService.create(formId, {
        url: url.trim(),
        events: selectedEvents,
      });
      setUrl("");
      setRevealedSecret(res.data?.data?.secret || null);
      toast.success("Webhook created");
      refetchWh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create webhook");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <h3 className="text-base font-bold text-gray-900">
          Add Webhook Endpoint
        </h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://api.example.com/webhooks/forms"
            className="h-9 text-xs flex-1"
          />
          <Button
            size="sm"
            onClick={handleCreate}
            disabled={saving || !url.trim()}
            className="gap-1.5 text-xs"
          >
            <Plus className="w-3.5 h-3.5" /> Add Webhook
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {WEBHOOK_EVENTS.map((ev) => {
            const active = selectedEvents.includes(ev);
            return (
              <button
                key={ev}
                type="button"
                onClick={() =>
                  setSelectedEvents((prev) =>
                    prev.includes(ev)
                      ? prev.filter((x) => x !== ev)
                      : [...prev, ev],
                  )
                }
                className={`px-2.5 py-1 rounded-full text-[11px] border ${
                  active
                    ? "bg-blue-50 border-blue-400 text-blue-700 font-medium"
                    : "bg-gray-50 border-gray-200 text-gray-600"
                }`}
              >
                {ev}
              </button>
            );
          })}
        </div>

        {revealedSecret && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs flex items-center justify-between gap-2">
            <span>
              <strong>Signing Secret (copy now):</strong>{" "}
              <code className="font-mono">{revealedSecret}</code>
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(revealedSecret);
                toast.success("Secret copied");
              }}
              className="h-7 text-xs"
            >
              Copy
            </Button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
        <h4 className="text-sm font-bold text-gray-900">
          Configured Webhooks ({webhooks.length})
        </h4>
        {webhooks.map((wh: any) => (
          <div
            key={wh.id}
            className="p-3 rounded-lg border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-gray-900 truncate">
                  {wh.url}
                </span>
                <Badge variant={wh.enabled ? "default" : "outline"}>
                  {wh.enabled ? "Active" : "Disabled"}
                </Badge>
              </div>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Secret: {wh.secretPreview || "whsec_••••"} • Events:{" "}
                {(wh.events || []).join(", ")}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const res = await webhooksService.regenerateSecret(
                    formId,
                    wh.id,
                  );
                  setRevealedSecret(res.data?.data?.secret || null);
                  toast.success("Secret rotated");
                  refetchWh();
                }}
                className="h-7 text-[11px]"
              >
                Rotate Secret
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await webhooksService.update(formId, wh.id, {
                    enabled: !wh.enabled,
                  });
                  refetchWh();
                }}
                className="h-7 text-[11px]"
              >
                {wh.enabled ? "Disable" : "Enable"}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={async () => {
                  await webhooksService.delete(formId, wh.id);
                  toast.success("Webhook deleted");
                  refetchWh();
                }}
                className="h-7 w-7 text-gray-400 hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
        <h4 className="text-sm font-bold text-gray-900">
          Delivery Logs ({logs.length})
        </h4>
        <div className="divide-y border rounded-lg">
          {logs.map((log: any) => (
            <div
              key={log._id || log.id}
              className="p-2.5 flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2">
                {log.status === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600" />
                )}
                <span>
                  <strong>{log.event}</strong> • HTTP {log.statusCode || "ERR"}{" "}
                  (Attempt {log.attempt})
                </span>
              </div>
              {log.status === "failed" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await webhooksService.retryLog(formId, log._id || log.id);
                    toast.success("Retry dispatched");
                    refetchLogs();
                  }}
                  className="h-7 text-[11px]"
                >
                  Retry
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 7. SCHEDULED FORMS PANEL
// ==========================================
export function ScheduledFormsPanel({ formId }: { formId: string }) {
  const { data, refetch } = useQuery({
    queryKey: ["form-schedules", formId],
    queryFn: () => settingsService.getFormSchedules(formId),
  });

  const [openAt, setOpenAt] = useState("");
  const [closeAt, setCloseAt] = useState("");
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
  const [saving, setSaving] = useState(false);

  const schedules = data?.data?.data || [];

  const handleCreate = async () => {
    if (!openAt && !closeAt) {
      toast.error("Select at least an open or close date/time");
      return;
    }
    setSaving(true);
    try {
      await settingsService.createSchedule(formId, {
        openAt: openAt ? new Date(openAt).toISOString() : null,
        closeAt: closeAt ? new Date(closeAt).toISOString() : null,
        timezone,
      });
      toast.success("Schedule saved");
      setOpenAt("");
      setCloseAt("");
      refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to save schedule");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 max-w-2xl text-xs">
        <h3 className="text-base font-bold text-gray-900">
          Schedule Automatic Open / Close
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Open Date & Time</Label>
            <Input
              type="datetime-local"
              value={openAt}
              onChange={(e) => setOpenAt(e.target.value)}
              className="h-9 text-xs mt-1"
            />
          </div>
          <div>
            <Label className="text-xs">Close Date & Time</Label>
            <Input
              type="datetime-local"
              value={closeAt}
              onChange={(e) => setCloseAt(e.target.value)}
              className="h-9 text-xs mt-1"
            />
          </div>
        </div>
        <div>
          <Label className="text-xs">Owner Timezone (stored in UTC)</Label>
          <Input
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="h-9 text-xs mt-1"
          />
        </div>
        <Button
          onClick={handleCreate}
          disabled={saving}
          size="sm"
          className="text-xs"
        >
          {saving ? "Scheduling..." : "Create Schedule"}
        </Button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
        <h4 className="text-sm font-bold text-gray-900">
          Schedules & Execution Logs ({schedules.length})
        </h4>
        {schedules.map((sch: any) => (
          <div
            key={sch.id}
            className="p-3 rounded-lg border border-gray-200 space-y-1.5 text-xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="capitalize">
                  {sch.status}
                </Badge>
                <span className="text-gray-600">TZ: {sch.timezone}</span>
              </div>
              {sch.status !== "cancelled" && sch.status !== "completed" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await settingsService.cancelSchedule(sch.id);
                    toast.success("Schedule cancelled");
                    refetch();
                  }}
                  className="h-7 text-[11px] text-red-600"
                >
                  Cancel
                </Button>
              )}
            </div>
            <p className="text-gray-700">
              {sch.openAt
                ? `Opens: ${new Date(sch.openAt).toLocaleString()}`
                : "Opens immediately"}{" "}
              •{" "}
              {sch.closeAt
                ? `Closes: ${new Date(sch.closeAt).toLocaleString()}`
                : "No close time"}
            </p>
            {(sch.executionLogs || []).length > 0 && (
              <div className="bg-gray-50 p-2 rounded text-[11px] text-gray-600 space-y-0.5">
                {sch.executionLogs.map((log: any, idx: number) => (
                  <p key={idx}>
                    [{log.action.toUpperCase()}] {log.message} (
                    {new Date(log.executedAt).toLocaleString()})
                  </p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
