import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Wifi, WifiOff, RefreshCw, Trash2, RotateCcw, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { settingsService } from "@/features/settings/api/settings.service";
import { useOfflineSync } from "@/features/offline-forms/hooks/useOfflineSync";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";

export function OfflineManagerPanel() {
  const {
    isOnline,
    syncing,
    submissions,
    pendingCount,
    failedCount,
    syncedCount,
    syncNow,
    removeItem,
    clearSynced,
  } = useOfflineSync();
  const [filter, setFilter] = useState<"all" | "pending" | "synced" | "failed">(
    "all",
  );

  const visible =
    filter === "all"
      ? submissions
      : submissions.filter((s) => s.status === filter);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isOnline ? (
            <Wifi className="w-5 h-5 text-emerald-600" />
          ) : (
            <WifiOff className="w-5 h-5 text-amber-600" />
          )}
          <div>
            <h3 className="text-base font-bold text-gray-900">
              Offline Submission Queue ({isOnline ? "Online" : "Offline"})
            </h3>
            <p className="text-xs text-gray-500">
              Pending: {pendingCount} • Synced: {syncedCount} • Failed:{" "}
              {failedCount}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={clearSynced}
            disabled={syncedCount === 0}
            className="text-xs"
          >
            Clear Synced
          </Button>
          <Button
            size="sm"
            onClick={async () => {
              const res = await syncNow();
              toast.success(
                `Synced ${res.synced} submission(s)${res.failed ? `, ${res.failed} failed` : ""}`,
              );
            }}
            disabled={!isOnline || syncing || pendingCount + failedCount === 0}
            className="gap-1.5 text-xs"
          >
            {syncing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            Sync Now
          </Button>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(["all", "pending", "synced", "failed"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-2.5 py-1 rounded text-xs capitalize ${
              filter === f
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="py-10 text-center text-xs text-gray-400 border border-dashed rounded-lg">
          No offline submissions in this queue.
        </div>
      ) : (
        <div className="divide-y border rounded-lg">
          {visible.map((item) => (
            <div
              key={item.clientSubmissionId}
              className="p-3 flex items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-gray-900">
                    {item.formTitle || item.slug}
                  </span>
                  <Badge
                    variant="outline"
                    className={
                      item.status === "synced"
                        ? "text-emerald-700 border-emerald-300 bg-emerald-50"
                        : item.status === "failed"
                          ? "text-red-700 border-red-300 bg-red-50"
                          : "text-amber-700 border-amber-300 bg-amber-50"
                    }
                  >
                    {item.status}
                  </Badge>
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  ID: {item.clientSubmissionId} •{" "}
                  {new Date(item.createdAt).toLocaleString()}
                  {item.referenceNumber
                    ? ` • Ref: ${item.referenceNumber}`
                    : ""}
                </p>
                {item.lastError && (
                  <p className="text-[11px] text-red-600 mt-0.5">
                    {item.lastError}
                  </p>
                )}
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => removeItem(item.clientSubmissionId)}
                className="h-7 w-7 text-gray-400 hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ==========================================
// 3. EXPIRY SETTINGS
// ==========================================
export function ExpirySettingsPanel({
  formId,
  onUpdated,
}: {
  formId: string;
  onUpdated: () => void;
}) {
  const { data, refetch } = useQuery({
    queryKey: ["access-settings", formId],
    queryFn: () => settingsService.getAccessSettings(formId),
  });
  const s = data?.data?.data;

  const [mode, setMode] = useState<"never" | "date" | "duration">("never");
  const [expiresAt, setExpiresAt] = useState("");
  const [durationValue, setDurationValue] = useState(24);
  const [durationUnit, setDurationUnit] = useState<"hours" | "days">("hours");
  const [closedMessage, setClosedMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!s) return;
    Promise.resolve().then(() => {
      setMode(
        (s.expirySettings?.mode as "never" | "date" | "duration") || "never",
      );
      setExpiresAt(
        s.expiresAt ? new Date(s.expiresAt).toISOString().slice(0, 16) : "",
      );
      setDurationValue(s.expirySettings?.durationValue || 24);
      setDurationUnit(
        (s.expirySettings?.durationUnit as "hours" | "days") || "hours",
      );
      setClosedMessage(s.expirySettings?.closedMessage || "");
    });
  }, [s]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await settingsService.updateAccessSettings(formId, {
        expirySettings: {
          mode,
          expiresAt:
            mode === "date" && expiresAt
              ? new Date(expiresAt).toISOString()
              : null,
          durationValue:
            mode === "duration" ? Number(durationValue) : undefined,
          durationUnit,
          closedMessage,
        },
      });
      toast.success("Expiry settings saved");
      refetch();
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const handleReopen = async () => {
    setSaving(true);
    try {
      await settingsService.reopenForm(formId, { extendHours: 0 });
      toast.success("Form manually reopened");
      refetch();
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-gray-900">
            Custom Form Expiry
          </h3>
          <p className="text-xs text-gray-500">
            Current Status: <span className="font-semibold">{s?.status}</span>
            {s?.expiresAt
              ? ` • Expires: ${new Date(s.expiresAt).toLocaleString()}`
              : " • No expiry"}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={saving}
          onClick={handleReopen}
          className="gap-1.5 text-xs"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reopen Form
        </Button>
      </div>

      <div className="space-y-3 text-xs">
        <div>
          <Label className="text-xs">Expiry Rule</Label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as any)}
            className="w-full h-9 rounded-md border border-gray-200 px-3 text-xs mt-1 bg-white"
          >
            <option value="never">Never Expire</option>
            <option value="date">Expire on Specific Date & Time</option>
            <option value="duration">Expire After Custom Hours / Days</option>
          </select>
        </div>

        {mode === "date" && (
          <div>
            <Label className="text-xs">Expiry Date & Time</Label>
            <Input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="h-9 text-xs mt-1"
            />
          </div>
        )}

        {mode === "duration" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Duration</Label>
              <Input
                type="number"
                min={1}
                value={durationValue}
                onChange={(e) => setDurationValue(Number(e.target.value) || 1)}
                className="h-9 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">Unit</Label>
              <select
                value={durationUnit}
                onChange={(e) => setDurationUnit(e.target.value as any)}
                className="w-full h-9 rounded-md border border-gray-200 px-3 text-xs mt-1 bg-white"
              >
                <option value="hours">Hours</option>
                <option value="days">Days</option>
              </select>
            </div>
          </div>
        )}

        <div>
          <Label className="text-xs">Custom Closed / Expired Message</Label>
          <Input
            value={closedMessage}
            onChange={(e) => setClosedMessage(e.target.value)}
            placeholder="This form has expired and is no longer accepting responses."
            className="h-9 text-xs mt-1"
          />
        </div>

        <Button
          onClick={handleSave}
          disabled={saving}
          size="sm"
          className="text-xs"
        >
          {saving ? "Saving..." : "Save Expiry Settings"}
        </Button>
      </div>
    </div>
  );
}

// ==========================================
// 4. DUPLICATE RESPONSE SETTINGS
// ==========================================
