import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Download, Eye } from "lucide-react";
import { settingsService } from "@/features/settings/api/settings.service";
import { printHistoryService } from "@/features/print-history/api/printHistory.service";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { PrintHistoryTabSkeleton } from "./AccessAutomationSkeleton";

export function DuplicateSettingsPanel({ formId }: { formId: string }) {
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
export function PrintHistoryPanel({ forms }: { forms: any[] }) {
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
                <td colSpan={7} className="p-2">
                  <PrintHistoryTabSkeleton />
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
