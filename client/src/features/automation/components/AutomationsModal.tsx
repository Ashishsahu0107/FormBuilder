import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Webhook as WebhookIcon,
  Mail,
  Shield,
  Plus,
  Trash2,
  RefreshCw,
  Copy,
  GitBranch,
} from "lucide-react";
import { WorkflowBuilderPanel } from "./WorkflowBuilderPanel";
import { AutomationsAccessTab } from "./AutomationsAccessTab";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/shared/components/ui/tabs";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";
import { automationService } from "@/features/automation/api/automation.service";
import { webhooksService } from "@/features/webhooks/api/webhooks.service";
import type { FormField } from "@/features/form-builder/types/schema";

export interface AutomationsWorkspaceProps {
  formId: string;
  fields: FormField[];
  initialForm: any;
  enabled?: boolean;
}

export function AutomationsWorkspace({
  formId,
  fields,
  initialForm,
  enabled = true,
}: AutomationsWorkspaceProps) {
  const open = enabled;
  const queryClient = useQueryClient();

  // Webhook state
  const [newWebhookUrl, setNewWebhookUrl] = useState("");
  // Automation state
  const [autoName, setAutoName] = useState("Confirmation Email");
  const [recipientType, setRecipientType] = useState<
    "respondent" | "owner" | "custom"
  >("respondent");
  const [recipientFieldId, setRecipientFieldId] = useState(
    fields.find((f) => f.type === "email")?.id || "",
  );
  const [customEmail, setCustomEmail] = useState("");
  const [subject, setSubject] = useState(
    "Thank you for submitting {{formTitle}}",
  );
  const [bodyTemplate, setBodyTemplate] = useState(
    "We received your response ({{referenceNumber}}).",
  );

  // Access & Spam state
  const [password, setPassword] = useState("");
  const [allowedDomains, setAllowedDomains] = useState(
    (initialForm?.accessControl?.allowedDomains || []).join(", "),
  );
  const [unavailableMessage, setUnavailableMessage] = useState(
    initialForm?.accessControl?.unavailableMessage || "",
  );
  const [honeypotEnabled, setHoneypotEnabled] = useState<boolean>(
    initialForm?.accessControl?.honeypotEnabled ?? true,
  );
  const [captchaEnabled, setCaptchaEnabled] = useState<boolean>(
    !!initialForm?.accessControl?.captchaEnabled,
  );
  const [saveAndContinueEnabled, setSaveAndContinueEnabled] = useState<boolean>(
    !!initialForm?.saveAndContinue?.enabled,
  );
  const [expiryDays, setExpiryDays] = useState<number>(
    initialForm?.saveAndContinue?.expiryDays || 7,
  );

  const { data: webhooksRes } = useQuery({
    queryKey: ["webhooks", formId],
    queryFn: () => webhooksService.getAll(formId),
    enabled: open,
  });
  const { data: webhookLogsRes } = useQuery({
    queryKey: ["webhook-logs", formId],
    queryFn: () => webhooksService.getLogs(formId),
    enabled: open,
  });
  const { data: autosRes } = useQuery({
    queryKey: ["automations", formId],
    queryFn: () => automationService.getEmailAutomations(formId),
    enabled: open,
  });
  const { data: autoLogsRes } = useQuery({
    queryKey: ["automation-logs", formId],
    queryFn: () => automationService.getEmailLogs(formId),
    enabled: open,
  });

  const webhooks = webhooksRes?.data.data || [];
  const webhookLogs = webhookLogsRes?.data.data || [];
  const automations = autosRes?.data.data || [];
  const autoLogs = autoLogsRes?.data.data || [];

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWebhookUrl.trim()) return;
    try {
      await webhooksService.create(formId, {
        url: newWebhookUrl.trim(),
      });
      setNewWebhookUrl("");
      queryClient.invalidateQueries({ queryKey: ["webhooks", formId] });
      toast.success("Webhook added");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Invalid webhook URL");
    }
  };

  const handleCreateAutomation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await automationService.createEmailAutomation(formId, {
        name: autoName,
        trigger: "submission",
        recipientType,
        recipientFieldId:
          recipientType === "respondent" ? recipientFieldId : undefined,
        customEmail: recipientType === "custom" ? customEmail : undefined,
        subject,
        bodyTemplate,
      });
      queryClient.invalidateQueries({ queryKey: ["automations", formId] });
      toast.success("Email automation created");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to create automation");
    }
  };

  const handleSaveAccess = async () => {
    try {
      await automationService.updateAccessSettings(formId, {
        password: password.trim() || undefined,
        allowedDomains: allowedDomains
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean),
        unavailableMessage,
        honeypotEnabled,
        captchaEnabled,
        saveAndContinue: {
          enabled: saveAndContinueEnabled,
          expiryDays,
        },
      });
      setPassword("");
      toast.success("Access & spam settings saved");
    } catch {
      toast.error("Failed to save access settings");
    }
  };

  return (
    <Tabs
      defaultValue="workflows"
      className="flex-1 flex flex-col min-h-0"
    >
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 overflow-x-auto">
        <TabsList className="inline-flex h-12 items-center gap-1.5 bg-transparent p-0">
          <TabsTrigger value="workflows" variant="primary" className="gap-1.5 text-xs sm:text-sm px-3.5 py-2 whitespace-nowrap">
            <GitBranch className="w-4 h-4" /> Workflows
          </TabsTrigger>
          <TabsTrigger value="webhooks" variant="primary" className="gap-1.5 text-xs sm:text-sm px-3.5 py-2 whitespace-nowrap">
            <WebhookIcon className="w-4 h-4" /> Webhooks
          </TabsTrigger>
          <TabsTrigger value="emails" variant="primary" className="gap-1.5 text-xs sm:text-sm px-3.5 py-2 whitespace-nowrap">
            <Mail className="w-4 h-4" /> Email Automations
          </TabsTrigger>
          <TabsTrigger value="access" variant="primary" className="gap-1.5 text-xs sm:text-sm px-3.5 py-2 whitespace-nowrap">
            <Shield className="w-4 h-4" /> Access &amp; Spam
          </TabsTrigger>
        </TabsList>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-7xl mx-auto">
            <TabsContent value="workflows" className="mt-0">
              <WorkflowBuilderPanel formId={formId} fields={fields} />
            </TabsContent>
            {/* WEBHOOKS */}
            <TabsContent value="webhooks" className="space-y-5 mt-0">
              <form onSubmit={handleCreateWebhook} className="flex gap-2">
                <Input
                  value={newWebhookUrl}
                  onChange={(e) => setNewWebhookUrl(e.target.value)}
                  placeholder="https://api.example.com/webhooks/form"
                  className="h-9 text-xs flex-1"
                />
                <Button type="submit" size="sm" className="gap-1">
                  <Plus className="w-3.5 h-3.5" /> Add Webhook
                </Button>
              </form>

              <div className="space-y-2">
                {webhooks.map((wh: any) => (
                  <div
                    key={wh.id}
                    className="p-3 rounded-lg border border-gray-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-mono text-gray-900 truncate">
                        {wh.url}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-gray-400 font-mono">
                          Secret: {wh.secret.slice(0, 14)}...
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(wh.secret);
                            toast.success("Signing secret copied");
                          }}
                          className="text-[10px] text-blue-600 inline-flex items-center gap-0.5"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={wh.enabled}
                        onChange={async (e) => {
                          await webhooksService.update(formId, wh.id, {
                            enabled: e.target.checked,
                          });
                          queryClient.invalidateQueries({
                            queryKey: ["webhooks", formId],
                          });
                        }}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await webhooksService.delete(formId, wh.id);
                          queryClient.invalidateQueries({
                            queryKey: ["webhooks", formId],
                          });
                        }}
                        className="text-gray-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {webhookLogs.length > 0 && (
                <div className="pt-3 border-t border-gray-100 space-y-2">
                  <h4 className="text-xs font-semibold text-gray-500 uppercase">
                    Recent Delivery Logs
                  </h4>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {webhookLogs.map((log: any) => (
                      <div
                        key={log._id}
                        className="flex items-center justify-between text-xs p-2 rounded bg-gray-50 border border-gray-100"
                      >
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              log.status === "success"
                                ? "default"
                                : "destructive"
                            }
                            className="text-[10px]"
                          >
                            {log.status}
                          </Badge>
                          <span className="text-gray-600">
                            Attempt {log.attempt}
                          </span>
                          {log.statusCode && (
                            <span className="font-mono text-gray-500">
                              HTTP {log.statusCode}
                            </span>
                          )}
                        </div>
                        {log.status === "failed" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              await webhooksService.retryLog(formId, log._id);
                              queryClient.invalidateQueries({
                                queryKey: ["webhook-logs", formId],
                              });
                              toast.success("Retry dispatched");
                            }}
                            className="h-6 px-2 text-[11px] gap-1"
                          >
                            <RefreshCw className="w-3 h-3" /> Retry
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* EMAIL AUTOMATIONS */}
            <TabsContent value="emails" className="space-y-5 mt-0">
              <form
                onSubmit={handleCreateAutomation}
                className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 space-y-3"
              >
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={autoName}
                    onChange={(e) => setAutoName(e.target.value)}
                    placeholder="Automation name"
                    className="h-8 text-xs bg-white"
                  />
                  <select
                    value={recipientType}
                    onChange={(e) => setRecipientType(e.target.value as any)}
                    className="h-8 rounded border border-gray-200 px-2 text-xs bg-white"
                  >
                    <option value="respondent">Respondent Email Field</option>
                    <option value="owner">Form Owner</option>
                    <option value="custom">Custom Email</option>
                  </select>
                </div>

                {recipientType === "respondent" && (
                  <select
                    value={recipientFieldId}
                    onChange={(e) => setRecipientFieldId(e.target.value)}
                    className="w-full h-8 rounded border border-gray-200 px-2 text-xs bg-white"
                  >
                    <option value="">Select email field...</option>
                    {fields
                      .filter((f) => f.type === "email")
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                  </select>
                )}

                {recipientType === "custom" && (
                  <Input
                    type="email"
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    placeholder="team@company.com"
                    className="h-8 text-xs bg-white"
                  />
                )}

                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Email subject (supports {{formTitle}}, {{referenceNumber}})"
                  className="h-8 text-xs bg-white"
                />
                <textarea
                  value={bodyTemplate}
                  onChange={(e) => setBodyTemplate(e.target.value)}
                  rows={3}
                  className="w-full rounded border border-gray-200 px-2.5 py-1.5 text-xs bg-white"
                  placeholder="Email body..."
                />
                <Button type="submit" size="sm" className="gap-1">
                  <Plus className="w-3.5 h-3.5" /> Add Email Rule
                </Button>
              </form>

              <div className="space-y-2">
                {automations.map((a: any) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-lg border border-gray-200 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-semibold text-gray-900">
                        {a.name}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        To: {a.recipientType} • Subject: {a.subject}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await automationService.deleteEmailAutomation(
                          formId,
                          a.id,
                        );
                        queryClient.invalidateQueries({
                          queryKey: ["automations", formId],
                        });
                      }}
                      className="text-gray-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {autoLogs.length > 0 && (
                <div className="pt-3 border-t border-gray-100 space-y-1.5">
                  <h4 className="text-xs font-semibold text-gray-500 uppercase">
                    Email Delivery Logs
                  </h4>
                  {autoLogs.map((l: any) => (
                    <div
                      key={l._id}
                      className="flex items-center justify-between text-xs p-2 rounded bg-gray-50"
                    >
                      <span>
                        {l.to} — {l.subject}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {l.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* ACCESS CONTROL, CAPTCHA & SAVE-AND-CONTINUE */}
            <TabsContent value="access" className="space-y-4 mt-0">
              <AutomationsAccessTab
                formId={formId}
                hasPassword={initialForm?.accessControl?.hasPassword}
                password={password}
                onPasswordChange={setPassword}
                allowedDomains={allowedDomains}
                onAllowedDomainsChange={setAllowedDomains}
                unavailableMessage={unavailableMessage}
                onUnavailableMessageChange={setUnavailableMessage}
                honeypotEnabled={honeypotEnabled}
                onHoneypotEnabledChange={setHoneypotEnabled}
                captchaEnabled={captchaEnabled}
                onCaptchaEnabledChange={setCaptchaEnabled}
                saveAndContinueEnabled={saveAndContinueEnabled}
                onSaveAndContinueEnabledChange={setSaveAndContinueEnabled}
                expiryDays={expiryDays}
                onExpiryDaysChange={setExpiryDays}
                onSaveAccess={handleSaveAccess}
              />
            </TabsContent>
        </div>
      </div>
    </Tabs>
  );
}

interface AutomationsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formId: string;
  fields: FormField[];
  initialForm: any;
}

export function AutomationsModal({
  open,
  onOpenChange,
  formId,
  fields,
  initialForm,
}: AutomationsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-6xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white">
        <DialogHeader className="px-6 py-4 border-b border-gray-200">
          <DialogTitle className="text-base font-bold">
            Workflows, Automations, Webhooks &amp; Access Control
          </DialogTitle>
        </DialogHeader>
        <AutomationsWorkspace
          formId={formId}
          fields={fields}
          initialForm={initialForm}
          enabled={open}
        />
      </DialogContent>
    </Dialog>
  );
}
