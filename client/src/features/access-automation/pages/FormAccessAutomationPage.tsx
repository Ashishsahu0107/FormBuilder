import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  QrCode,
  Wifi,
  WifiOff,
  Clock,
  UserCheck,
  Printer,
  Webhook,
  CalendarClock,
  RefreshCw,
  Download,
  Copy,
  Trash2,
  Plus,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
} from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { formsService } from "@/features/forms/api/forms.service";
import { qrCodesService } from "@/features/qr-codes/api/qrCodes.service";
import { settingsService } from "@/features/settings/api/settings.service";
import { printHistoryService } from "@/features/print-history/api/printHistory.service";
import { webhooksService } from "@/features/webhooks/api/webhooks.service";
import { useOfflineSync } from "@/features/offline-forms/hooks/useOfflineSync";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";
import { Dropdown } from "@/shared/components/ui/dropdown";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

type TabId =
  | "qr"
  | "offline"
  | "expiry"
  | "duplicate"
  | "print-history"
  | "webhooks"
  | "schedules";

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

export function FormAccessAutomationPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabId>("qr");
  const [selectedFormId, setSelectedFormId] = useState<string>("");

  const { data: formsRes, isLoading: loadingForms } = useQuery({
    queryKey: ["forms-list-access-automation"],
    queryFn: () => formsService.getAll({ limit: 100 }),
  });

  const forms = formsRes?.data?.data || [];
  const activeFormId = selectedFormId || forms[0]?.id || "";

  const tabs: { id: TabId; label: string; icon: any }[] = [
    { id: "qr", label: "QR Code Manager", icon: QrCode },
    { id: "offline", label: "Offline Submissions", icon: Wifi },
    { id: "expiry", label: "Expiry Settings", icon: Clock },
    { id: "duplicate", label: "Duplicate Prevention", icon: UserCheck },
    { id: "print-history", label: "Print History", icon: Printer },
    { id: "webhooks", label: "Webhooks", icon: Webhook },
    { id: "schedules", label: "Scheduled Forms", icon: CalendarClock },
  ];

  return (
    <DashboardLayout title="Form Access & Automation">
      <div className="space-y-6">
        {/* Top Bar: Form Selector */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-gray-900">
              Form Access & Automation
            </h1>
            <p className="text-xs text-gray-500">
              Manage QR access, offline syncing, expiry, duplicate protection,
              print logs, webhooks, and schedules.
            </p>
          </div>
          <div className="flex items-center gap-2.5 min-w-[260px] sm:w-[320px]">
            <Label className="text-xs shrink-0 text-gray-600">Active Form:</Label>
            <Dropdown
              value={activeFormId}
              onChange={(val) => setSelectedFormId(val)}
              disabled={loadingForms}
              searchable={forms.length > 5}
              searchPlaceholder="Search forms..."
              placeholder="Select a form..."
              ariaLabel="Active Form"
              options={forms.map((f: any) => ({
                value: f.id,
                label: f.title,
                badge: f.status,
              }))}
            />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-gray-200">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {activeTab === "qr" && activeFormId && (
          <QrManagerPanel formId={activeFormId} />
        )}
        {activeTab === "offline" && <OfflineManagerPanel />}
        {activeTab === "expiry" && activeFormId && (
          <ExpirySettingsPanel
            formId={activeFormId}
            onUpdated={() =>
              queryClient.invalidateQueries({
                queryKey: ["forms-list-access-automation"],
              })
            }
          />
        )}
        {activeTab === "duplicate" && activeFormId && (
          <DuplicateSettingsPanel formId={activeFormId} />
        )}
        {activeTab === "print-history" && <PrintHistoryPanel forms={forms} />}
        {activeTab === "webhooks" && activeFormId && (
          <WebhooksPanel formId={activeFormId} />
        )}
        {activeTab === "schedules" && activeFormId && (
          <ScheduledFormsPanel formId={activeFormId} />
        )}
      </div>
    </DashboardLayout>
  );
}

// ==========================================
// 1. QR CODE MANAGER
// ==========================================
function QrManagerPanel({ formId }: { formId: string }) {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["qr-settings", formId],
    queryFn: () => qrCodesService.getQrSettings(formId),
  });
  const [updating, setUpdating] = useState(false);
  const qr = data?.data?.data;

  const handleToggle = async (enabled: boolean) => {
    setUpdating(true);
    try {
      await qrCodesService.updateQrSettings(formId, { enabled });
      toast.success(enabled ? "QR code enabled" : "QR code disabled");
      refetch();
    } finally {
      setUpdating(false);
    }
  };

  const handleRegenerate = async () => {
    setUpdating(true);
    try {
      await qrCodesService.updateQrSettings(formId, {
        regenerate: true,
      });
      toast.success("QR code regenerated");
      refetch();
    } finally {
      setUpdating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border p-8 text-center text-xs text-gray-500">
        Loading QR settings...
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
      <div className="flex flex-col items-center justify-center p-6 bg-gray-50 rounded-xl border border-gray-200">
        {qr?.svg ? (
          <div
            className={`w-52 h-52 bg-white p-3 rounded-lg shadow-xs ${
              !qr.enabled ? "opacity-40 grayscale" : ""
            }`}
          >
            <img
              src={`data:image/svg+xml;utf8,${encodeURIComponent(qr.svg)}`}
              alt="Form QR Code"
              className="w-full h-full object-contain"
            />
          </div>
        ) : null}
        <p className="text-[11px] text-gray-500 mt-3 text-center break-all max-w-xs">
          {qr?.publicUrl}
        </p>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-gray-900">
              QR Code Access
            </h3>
            <p className="text-xs text-gray-500">
              Scanning opens the public form directly and tracks visits.
            </p>
          </div>
          <Badge variant={qr?.enabled ? "default" : "outline"}>
            {qr?.enabled ? "Enabled" : "Disabled"}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-100">
            <p className="text-[11px] text-blue-600 font-medium">Total Scans</p>
            <p className="text-xl font-bold text-blue-900">
              {qr?.scanCount ?? 0}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-gray-50 border border-gray-200">
            <p className="text-[11px] text-gray-500 font-medium">
              Last Scanned
            </p>
            <p className="text-xs font-semibold text-gray-800 mt-1">
              {qr?.lastScannedAt
                ? new Date(qr.lastScannedAt).toLocaleString()
                : "Never"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              navigator.clipboard.writeText(qr?.publicUrl || "");
              toast.success("QR URL copied");
            }}
            className="gap-1.5 text-xs"
          >
            <Copy className="w-3.5 h-3.5" /> Copy URL
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={updating}
            onClick={handleRegenerate}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Regenerate
          </Button>
          <Button
            size="sm"
            variant={qr?.enabled ? "outline" : "default"}
            disabled={updating}
            onClick={() => handleToggle(!qr?.enabled)}
            className="text-xs"
          >
            {qr?.enabled ? "Disable QR" : "Enable QR"}
          </Button>
        </div>

        <div className="pt-3 border-t border-gray-100 space-y-2">
          <p className="text-xs font-semibold text-gray-700">
            Download QR Code
          </p>
          <div className="flex flex-wrap gap-2">
            {(["png", "svg", "pdf"] as const).map((fmt) => (
              <Button
                key={fmt}
                size="sm"
                variant="outline"
                onClick={() =>
                  qrCodesService.downloadQr(formId, fmt, `form-qr.${fmt}`)
                }
                className="gap-1.5 text-xs uppercase"
              >
                <Download className="w-3.5 h-3.5" /> {fmt}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. OFFLINE SUBMISSION MANAGER
// ==========================================
function OfflineManagerPanel() {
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
function ExpirySettingsPanel({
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
function DuplicateSettingsPanel({ formId }: { formId: string }) {
  const { data, refetch } = useQuery({
    queryKey: ["access-settings", formId],
    queryFn: () => settingsService.getAccessSettings(formId),
  });
  const s = data?.data?.data;

  const [mode, setMode] = useState<"none" | "email" | "mobile" | "both">(
    "none",
  );
  const [message, setMessage] = useState("");
  const [requireVerification, setRequireVerification] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!s) return;
    Promise.resolve().then(() => {
      setMode(s.duplicatePrevention?.mode || "none");
      setMessage(s.duplicatePrevention?.message || "");
      setRequireVerification(!!s.duplicatePrevention?.requireVerification);
    });
  }, [s]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await settingsService.updateAccessSettings(formId, {
        duplicatePrevention: { mode, message, requireVerification },
      });
      toast.success("Duplicate prevention settings saved");
      refetch();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 max-w-2xl text-xs">
      <div>
        <h3 className="text-base font-bold text-gray-900">
          One Response Per User
        </h3>
        <p className="text-xs text-gray-500">
          Atomically block duplicate submissions using case-insensitive email
          and normalized mobile numbers.
        </p>
      </div>

      <div>
        <Label className="text-xs">Restriction Mode</Label>
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as any)}
          className="w-full h-9 rounded-md border border-gray-200 px-3 text-xs mt-1 bg-white"
        >
          <option value="none">Disable Duplicate Prevention</option>
          <option value="email">One Response Per Email</option>
          <option value="mobile">One Response Per Mobile Number</option>
          <option value="both">One Response Per Email & Mobile Number</option>
        </select>
      </div>

      <label className="flex items-center justify-between py-2 border-y border-gray-100 cursor-pointer">
        <span>Require Email / Mobile Verification Check</span>
        <input
          type="checkbox"
          checked={requireVerification}
          onChange={(e) => setRequireVerification(e.target.checked)}
        />
      </label>

      <div>
        <Label className="text-xs">Duplicate Submission Message</Label>
        <Input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="You have already submitted a response to this form."
          className="h-9 text-xs mt-1"
        />
      </div>

      <Button
        onClick={handleSave}
        disabled={saving}
        size="sm"
        className="text-xs"
      >
        {saving ? "Saving..." : "Save Duplicate Settings"}
      </Button>
    </div>
  );
}

// ==========================================
// 5. PRINT HISTORY DASHBOARD
// ==========================================
function PrintHistoryPanel({ forms }: { forms: any[] }) {
  const [search, setSearch] = useState("");
  const [formFilter, setFormFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [detail, setDetail] = useState<any>(null);

  const params = {
    search: search || undefined,
    formId: formFilter || undefined,
    action: actionFilter || undefined,
    limit: 30,
  };

  const { data, isLoading } = useQuery({
    queryKey: ["global-print-history", params],
    queryFn: () => printHistoryService.getPrintHistory(params),
  });

  const items = data?.data?.data?.items || [];

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <h3 className="text-base font-bold text-gray-900">Print History</h3>
        <Button
          size="sm"
          variant="outline"
          onClick={() => printHistoryService.exportPrintHistoryCsv(params)}
          className="gap-1.5 text-xs"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search form, user, paper size..."
          className="h-8 text-xs"
        />
        <select
          value={formFilter}
          onChange={(e) => setFormFilter(e.target.value)}
          className="h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
        >
          <option value="">All Forms</option>
          {forms.map((f) => (
            <option key={f.id} value={f.id}>
              {f.title}
            </option>
          ))}
        </select>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="h-8 rounded-md border border-gray-200 px-2 text-xs bg-white"
        >
          <option value="">All Actions</option>
          <option value="pdf_export">PDF Export</option>
          <option value="direct_print">Direct Print</option>
          <option value="print_preview">Print Preview</option>
        </select>
      </div>

      <div className="overflow-x-auto border rounded-lg">
        <table className="w-full text-xs text-left">
          <thead className="bg-gray-50 text-gray-600 border-b">
            <tr>
              <th className="p-2.5">Form</th>
              <th className="p-2.5">User</th>
              <th className="p-2.5">Action</th>
              <th className="p-2.5">Mode / Paper</th>
              <th className="p-2.5">Copies / Pages</th>
              <th className="p-2.5">Date</th>
              <th className="p-2.5 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-gray-400">
                  Loading print history...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-gray-400">
                  No print records found.
                </td>
              </tr>
            ) : (
              items.map((item: any) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="p-2.5 font-medium text-gray-900">
                    {item.formTitle}
                  </td>
                  <td className="p-2.5 text-gray-600">{item.userName}</td>
                  <td className="p-2.5 capitalize">
                    {String(item.action).replace("_", " ")}
                  </td>
                  <td className="p-2.5">
                    <span className="uppercase">{item.mode}</span> •{" "}
                    {item.paperSize}
                  </td>
                  <td className="p-2.5">
                    {item.copies || 1} copy / {item.pageCount} pg
                  </td>
                  <td className="p-2.5 text-gray-500">
                    {new Date(item.createdAt).toLocaleString()}
                  </td>
                  <td className="p-2.5 text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDetail(item)}
                      className="h-7 w-7"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-md bg-white p-6 rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Print Record Details
            </DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-2 text-xs text-gray-700 mt-2">
              <p>
                <strong>Form:</strong> {detail.formTitle}
              </p>
              <p>
                <strong>User:</strong> {detail.userName}
              </p>
              <p>
                <strong>Action:</strong> {detail.action}
              </p>
              <p>
                <strong>Mode:</strong> {detail.mode}
              </p>
              <p>
                <strong>Paper Size:</strong> {detail.paperSize}
              </p>
              <p>
                <strong>Layout:</strong> {detail.layoutType || "Standard"}
              </p>
              <p>
                <strong>Copies:</strong> {detail.copies || 1}
              </p>
              <p>
                <strong>Pages:</strong> {detail.pageCount}
              </p>
              <p>
                <strong>Timestamp:</strong>{" "}
                {new Date(detail.createdAt).toLocaleString()}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ==========================================
// 6. WEBHOOKS PANEL
// ==========================================
function WebhooksPanel({ formId }: { formId: string }) {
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
function ScheduledFormsPanel({ formId }: { formId: string }) {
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
