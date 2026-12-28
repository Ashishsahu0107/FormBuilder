import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { RefreshCw, Download, Copy, Printer, Eye } from "lucide-react";
import { qrCodesService } from "@/features/qr-codes/api/qrCodes.service";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";
import { QrPanelSkeleton } from "./AccessAutomationSkeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

export function QrManagerPanel({ formId }: { formId: string }) {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["qr-settings", formId],
    queryFn: () => qrCodesService.getQrSettings(formId),
  });
  const [updating, setUpdating] = useState(false);
  const qr = data?.data?.data;

  const [fgColor, setFgColor] = useState("#111827");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [size, setSize] = useState(320);
  const [logoUrl, setLogoUrl] = useState("");
  const [posterTitle, setPosterTitle] = useState("");
  const [posterSubtitle, setPosterSubtitle] = useState("");
  const [syncedQrKey, setSyncedQrKey] = useState<string | null>(null);

  const qrSyncKey = qr
    ? `${formId}:${qr.token || ""}:${qr.fgColor || ""}:${qr.bgColor || ""}:${qr.size || ""}:${qr.posterTitle || ""}:${qr.posterSubtitle || ""}`
    : null;
  if (qr && qrSyncKey && qrSyncKey !== syncedQrKey) {
    setSyncedQrKey(qrSyncKey);
    setFgColor(qr.fgColor || "#111827");
    setBgColor(qr.bgColor || "#ffffff");
    setSize(qr.size || 320);
    setLogoUrl(qr.logoUrl || "");
    setPosterTitle(qr.posterTitle || "");
    setPosterSubtitle(qr.posterSubtitle || "");
  }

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
      toast.success("QR code link regenerated");
      refetch();
    } finally {
      setUpdating(false);
    }
  };

  const handleSaveStyle = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdating(true);
    try {
      await qrCodesService.updateQrSettings(formId, {
        fgColor,
        bgColor,
        size,
        logoUrl,
        posterTitle,
        posterSubtitle,
      });
      toast.success("QR customization saved");
      refetch();
    } catch {
      toast.error("Failed to save QR customization");
    } finally {
      setUpdating(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300_000) {
      toast.error("Logo image must be under 300 KB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  if (isLoading) {
    return <QrPanelSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Analytics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-[11px] font-medium text-blue-600">QR Scans</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {qr?.scanCount ?? 0}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">
            {qr?.lastScannedAt
              ? `Last: ${new Date(qr.lastScannedAt).toLocaleDateString()}`
              : "No scans yet"}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-[11px] font-medium text-indigo-600">Link Visits</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {qr?.views ?? 0}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">Total form opens</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-[11px] font-medium text-emerald-600">
            Submissions
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {qr?.responseCount ?? 0}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">Completed entries</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-[11px] font-medium text-purple-600">
            Conversion Rate
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {qr?.overallConversionRate ?? 0}%
          </p>
          <p className="text-[11px] text-gray-400 mt-1">
            Scan conversion: {qr?.scanConversionRate ?? 0}%
          </p>
        </div>
      </div>

      {/* Main QR Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Left: Preview & Downloads */}
        <div className="flex flex-col items-center justify-center p-6 bg-gray-50 rounded-xl border border-gray-200 space-y-4">
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-semibold text-gray-700">
              Live QR Preview
            </span>
            <Badge variant={qr?.enabled ? "default" : "outline"}>
              {qr?.enabled ? "Enabled" : "Disabled"}
            </Badge>
          </div>

          {qr?.svg ? (
            <div
              className={`relative w-56 h-56 p-3 rounded-xl shadow-xs border border-gray-200 flex items-center justify-center ${
                !qr.enabled ? "opacity-40 grayscale" : ""
              }`}
              style={{ backgroundColor: bgColor }}
            >
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(qr.svg)}`}
                alt="Form QR Code"
                className="w-full h-full object-contain"
              />
              {logoUrl && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-11 h-11 rounded-lg bg-white p-1 shadow-sm border border-gray-100 flex items-center justify-center">
                    <img
                      src={logoUrl}
                      alt="QR Logo"
                      className="w-full h-full object-contain rounded"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : null}

          <p className="text-[11px] text-gray-500 text-center break-all max-w-sm">
            {qr?.publicUrl}
          </p>

          <div className="flex flex-wrap justify-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(qr?.publicUrl || "");
                toast.success("QR URL copied");
              }}
              className="gap-1.5 text-xs"
            >
              <Copy className="w-3.5 h-3.5" /> Copy QR Link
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

          <div className="w-full pt-3 border-t border-gray-200 space-y-2">
            <p className="text-xs font-semibold text-gray-700 text-center">
              Download QR & Printable Poster
            </p>
            <div className="flex flex-wrap justify-center gap-2">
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
              <Button
                size="sm"
                onClick={() =>
                  qrCodesService.downloadQr(
                    formId,
                    "poster",
                    "form-qr-poster.pdf",
                  )
                }
                className="gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Printer className="w-3.5 h-3.5" /> Printable Poster (PDF)
              </Button>
            </div>
          </div>
        </div>

        {/* Right: QR Customization & Poster Settings */}
        <form onSubmit={handleSaveStyle} className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-gray-900">
              QR Customization & Poster
            </h3>
            <p className="text-xs text-gray-500">
              Customize colors, size, center logo, and printable poster text.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Foreground Color</Label>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="w-9 h-9 rounded border border-gray-200 cursor-pointer"
                />
                <Input
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Background Color</Label>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-9 h-9 rounded border border-gray-200 cursor-pointer"
                />
                <Input
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div>
            <Label className="text-xs">Export Size (px)</Label>
            <select
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="mt-1 w-full h-9 rounded-md border border-gray-200 px-3 text-xs bg-white"
            >
              <option value={240}>Small (240 × 240)</option>
              <option value={320}>Medium (320 × 320)</option>
              <option value={512}>Large (512 × 512)</option>
              <option value={768}>High-Res (768 × 768)</option>
            </select>
          </div>

          <div>
            <Label className="text-xs">Center Logo (Optional)</Label>
            <div className="flex items-center gap-2 mt-1">
              <Input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoUpload}
                className="h-9 text-xs"
              />
              {logoUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setLogoUrl("")}
                  className="h-9 text-xs shrink-0"
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          <div>
            <Label className="text-xs">Poster Headline</Label>
            <Input
              value={posterTitle}
              onChange={(e) => setPosterTitle(e.target.value)}
              placeholder="e.g. Scan to Check In"
              className="mt-1 h-9 text-xs"
            />
          </div>

          <div>
            <Label className="text-xs">Poster Subtitle / Instructions</Label>
            <textarea
              value={posterSubtitle}
              onChange={(e) => setPosterSubtitle(e.target.value)}
              rows={2}
              placeholder="Point your phone camera at the QR code to open the form..."
              className="mt-1 w-full rounded-md border border-gray-200 px-3 py-2 text-xs"
            />
          </div>

          <Button
            type="submit"
            disabled={updating}
            className="w-full h-9 text-xs bg-blue-600 hover:bg-blue-700 text-white"
          >
            {updating ? "Saving..." : "Save QR Customization"}
          </Button>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 2. OFFLINE SUBMISSION MANAGER
// ==========================================
