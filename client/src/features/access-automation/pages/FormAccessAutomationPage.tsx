import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QrCode, Wifi, Clock, UserCheck, Printer, Webhook, CalendarClock } from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { formsService } from "@/features/forms/api/forms.service";
import { Dropdown } from "@/shared/components/ui/dropdown";
import { Label } from "@/shared/components/ui/label";
import { QrManagerPanel } from "../components/QrManagerPanel";
import { OfflineManagerPanel, ExpirySettingsPanel } from "../components/OfflineAndExpiryPanels";
import { DuplicateSettingsPanel, PrintHistoryPanel } from "../components/DuplicateAndPrintPanels";
import { WebhooksPanel, ScheduledFormsPanel } from "../components/WebhooksAndSchedulePanels";

type TabId =
  | "qr"
  | "offline"
  | "expiry"
  | "duplicate"
  | "print-history"
  | "webhooks"
  | "schedules";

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
              loading={loadingForms}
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
