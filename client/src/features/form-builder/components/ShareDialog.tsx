import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import toast from "react-hot-toast";
import {
  Copy,
  Download,
  ExternalLink,
  Globe,
  PauseCircle,
  PlayCircle,
  Printer,
  Settings2,
} from "lucide-react";
import { qrCodesService } from "@/features/qr-codes/api/qrCodes.service";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/shared/components/ui/tabs";
import { workflowService } from "@/features/forms/api/workflow.service";

interface ShareDialogProps {
  formId?: string;
  formSlug: string;
  formStatus?: string;
  initialSettings?: any;
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
}

export function ShareDialog({
  formId,
  formSlug,
  formStatus = "ACTIVE",
  initialSettings,
  isOpen,
  onClose,
  onUpdated,
}: ShareDialogProps) {
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(formStatus);
  const [prevFormStatus, setPrevFormStatus] = useState(formStatus);
  if (formStatus !== prevFormStatus) {
    setPrevFormStatus(formStatus);
    setStatus(formStatus);
  }

  const [maxResponses, setMaxResponses] = useState<string>(
    initialSettings?.maxResponses ? String(initialSettings.maxResponses) : "",
  );
  const [expiresAt, setExpiresAt] = useState<string>(
    initialSettings?.expiresAt
      ? new Date(initialSettings.expiresAt).toISOString().slice(0, 16)
      : "",
  );
  const [scheduledAt, setScheduledAt] = useState<string>(
    initialSettings?.scheduledAt
      ? new Date(initialSettings.scheduledAt).toISOString().slice(0, 16)
      : "",
  );
  const [isPaused, setIsPaused] = useState<boolean>(
    !!initialSettings?.isPaused,
  );
  const [allowMultiple, setAllowMultiple] = useState<boolean>(
    initialSettings?.publishingSettings?.allowMultipleResponses ?? true,
  );
  const [requireAuth, setRequireAuth] = useState<boolean>(
    !!initialSettings?.publishingSettings?.requireAuth,
  );
  const [notifyOnSub, setNotifyOnSub] = useState<boolean>(
    initialSettings?.publishingSettings?.notifyOnSubmission ?? true,
  );
  const [notificationEmail, setNotificationEmail] = useState<string>(
    initialSettings?.publishingSettings?.notificationEmail || "",
  );
  const [webhookUrl, setWebhookUrl] = useState<string>(
    initialSettings?.publishingSettings?.webhookUrl || "",
  );
  const [dailySummary, setDailySummary] = useState<boolean>(
    !!initialSettings?.publishingSettings?.dailySummary,
  );

  const publicUrl = `${window.location.origin}/forms/${formSlug}`;
  const embedCode = `<iframe src="${publicUrl}?embed=true" width="100%" height="800px" frameborder="0" style="border: none; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);"></iframe>`;

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const buildPayload = () => ({
    maxResponses: maxResponses ? Number(maxResponses) : null,
    expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
    scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
    isPaused,
    publishingSettings: {
      allowMultipleResponses: allowMultiple,
      requireAuth,
      notifyOnSubmission: notifyOnSub,
      notificationEmail: notificationEmail.trim() || undefined,
      webhookUrl: webhookUrl.trim() || undefined,
      dailySummary,
    },
  });

  const handlePublishAction = async (
    action: "publish" | "unpublish" | "republish" | "save",
  ) => {
    if (!formId) return;
    setSaving(true);
    try {
      if (action === "publish") {
        await workflowService.publish(formId, buildPayload());
        setStatus("ACTIVE");
        toast.success("Form published!");
      } else if (action === "unpublish") {
        await workflowService.unpublish(formId);
        setStatus("DEACTIVATED");
        setIsPaused(true);
        toast.success("Form unpublished");
      } else if (action === "republish") {
        await workflowService.republish(formId);
        setStatus("ACTIVE");
        setIsPaused(false);
        toast.success("Form republished");
      } else {
        await workflowService.updatePublishingSettings(formId, buildPayload());
        toast.success("Publishing settings saved");
      }
      onUpdated?.();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Action failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between pr-8">
            <span>Publish & Share Form</span>
            {formId && (
              <div className="flex items-center gap-2">
                {status === "ACTIVE" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    onClick={() => handlePublishAction("unpublish")}
                    className="h-7 text-xs text-orange-600 border-orange-200 hover:bg-orange-50 gap-1"
                  >
                    <PauseCircle className="w-3.5 h-3.5" /> Unpublish
                  </Button>
                ) : status === "DEACTIVATED" ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving}
                    onClick={() => handlePublishAction("republish")}
                    className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                  >
                    <PlayCircle className="w-3.5 h-3.5" /> Republish
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving}
                    onClick={() => handlePublishAction("publish")}
                    className="h-7 text-xs bg-blue-600 hover:bg-blue-700 text-white gap-1"
                  >
                    <Globe className="w-3.5 h-3.5" /> Publish Now
                  </Button>
                )}
              </div>
            )}
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="link" className="w-full mt-2">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="link">Link & QR</TabsTrigger>
            <TabsTrigger value="embed">Embed</TabsTrigger>
            {formId && (
              <TabsTrigger value="settings" className="gap-1">
                <Settings2 className="w-3.5 h-3.5" /> Controls
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent
            value="link"
            className="py-5 space-y-5 flex flex-col items-center"
          >
            <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
              <QRCodeSVG
                value={publicUrl}
                size={190}
                level="H"
                includeMargin={true}
              />
            </div>
            <div className="w-full space-y-2">
              <label className="text-xs font-semibold text-gray-700">
                Public Form URL
              </label>
              <div className="flex gap-2">
                <Input
                  value={publicUrl}
                  readOnly
                  className="bg-gray-50 text-xs"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleCopy(publicUrl)}
                  title="Copy Link"
                >
                  <Copy
                    className={`w-4 h-4 ${copied ? "text-green-500" : ""}`}
                  />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => window.open(publicUrl, "_blank")}
                  title="Open Public Form"
                >
                  <ExternalLink className="w-4 h-4" />
                </Button>
              </div>
              {formId && (
                <div className="pt-3 flex flex-wrap justify-center gap-2">
                  {(["png", "svg", "pdf"] as const).map((fmt) => (
                    <Button
                      key={fmt}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        qrCodesService.downloadQr(
                          formId,
                          fmt,
                          `${formSlug || "form"}-qr.${fmt}`,
                        )
                      }
                      className="h-7 px-2.5 text-[11px] uppercase gap-1"
                    >
                      <Download className="w-3 h-3" /> {fmt}
                    </Button>
                  ))}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      qrCodesService.downloadQr(
                        formId,
                        "poster",
                        `${formSlug || "form"}-poster.pdf`,
                      )
                    }
                    className="h-7 px-2.5 text-[11px] gap-1 text-blue-600 border-blue-200 hover:bg-blue-50"
                  >
                    <Printer className="w-3 h-3" /> QR Poster
                  </Button>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="embed" className="py-5 space-y-4">
            <p className="text-xs text-gray-500">
              Copy this snippet to embed the form on any website.
            </p>
            <div className="bg-gray-900 text-gray-100 p-4 rounded-md font-mono text-xs overflow-x-auto whitespace-pre-wrap break-all border border-gray-800">
              {embedCode}
            </div>
            <Button
              className="w-full gap-2"
              onClick={() => handleCopy(embedCode)}
            >
              <Copy className="w-4 h-4" /> Copy Embed Code
            </Button>
          </TabsContent>

          {formId && (
            <TabsContent value="settings" className="py-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Max Responses</Label>
                  <Input
                    type="number"
                    min={1}
                    value={maxResponses}
                    onChange={(e) => setMaxResponses(e.target.value)}
                    placeholder="Unlimited"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Expiration Date</Label>
                  <Input
                    type="datetime-local"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Schedule Publish Date</Label>
                <Input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-gray-100 text-xs">
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Pause Submissions</span>
                  <input
                    type="checkbox"
                    checked={isPaused}
                    onChange={(e) => setIsPaused(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Allow Multiple Responses</span>
                  <input
                    type="checkbox"
                    checked={allowMultiple}
                    onChange={(e) => setAllowMultiple(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Require Login to Submit</span>
                  <input
                    type="checkbox"
                    checked={requireAuth}
                    onChange={(e) => setRequireAuth(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>In-App Notification on Submission</span>
                  <input
                    type="checkbox"
                    checked={notifyOnSub}
                    onChange={(e) => setNotifyOnSub(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Daily Summary Digest</span>
                  <input
                    type="checkbox"
                    checked={dailySummary}
                    onChange={(e) => setDailySummary(e.target.checked)}
                  />
                </label>
              </div>

              <div className="space-y-2 pt-2 border-t border-gray-100">
                <div className="space-y-1">
                  <Label className="text-xs">
                    Notification Email (optional)
                  </Label>
                  <Input
                    type="email"
                    value={notificationEmail}
                    onChange={(e) => setNotificationEmail(e.target.value)}
                    placeholder="alerts@company.com"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Webhook URL (optional)</Label>
                  <Input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://hooks.example.com/form"
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <Button
                type="button"
                onClick={() => handlePublishAction("save")}
                disabled={saving}
                className="w-full"
              >
                {saving ? "Saving..." : "Save Publishing Controls"}
              </Button>
            </TabsContent>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
