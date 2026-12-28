import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { BookOpen, Keyboard, ShieldCheck, LifeBuoy, Send } from "lucide-react";
import { DashboardLayout } from "@/features/dashboard/components/DashboardLayout";
import { supportService } from "../api/support.service";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";

export function HelpSupportPage() {
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState("medium");
  const [submitting, setSubmitting] = useState(false);

  const { data: ticketsRes } = useQuery({
    queryKey: ["my-support-tickets"],
    queryFn: () => supportService.getTickets(),
  });

  const tickets = ticketsRes?.data.data || [];

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSubmitting(true);
    try {
      await supportService.createTicket({
        subject: subject.trim(),
        message: message.trim(),
        priority: priority as "low" | "medium" | "high" | "urgent",
      });
      setSubject("");
      setMessage("");
      toast.success("Support ticket submitted");
      queryClient.invalidateQueries({ queryKey: ["my-support-tickets"] });
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to submit ticket");
    } finally {
      setSubmitting(false);
    }
  };

  const shortcuts = [
    ["Ctrl / Cmd + S", "Save form schema"],
    ["Ctrl / Cmd + Z", "Undo last builder change"],
    ["Ctrl / Cmd + Shift + Z", "Redo builder change"],
    ["Ctrl / Cmd + C / V", "Copy and paste selected field"],
    ["Delete", "Delete selected field"],
    ["Escape", "Deselect current field"],
  ];

  return (
    <DashboardLayout title="Help & Support">
      <div className="max-w-4xl space-y-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Help & Support</h2>
          <p className="text-sm text-gray-500">
            Quick guides, keyboard shortcuts, and direct support tickets.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs space-y-2">
            <div className="flex items-center gap-2 text-blue-600 font-semibold text-sm">
              <BookOpen className="w-4 h-4" /> Form Lifecycle
            </div>
            <p className="text-xs text-gray-600 leading-relaxed">
              Forms start as <strong>DRAFT</strong>. Once designed, submit them
              for review or publish directly to generate a public URL, QR code,
              and embed snippet.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs space-y-2">
            <div className="flex items-center gap-2 text-emerald-600 font-semibold text-sm">
              <ShieldCheck className="w-4 h-4" /> Security & Access
            </div>
            <p className="text-xs text-gray-600 leading-relaxed">
              Only <strong>ACTIVE</strong> published forms are accessible via
              public URLs. Draft and archived forms remain private to your
              workspace.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-gray-900 font-semibold text-sm">
              <LifeBuoy className="w-4 h-4 text-blue-600" /> Contact Support
            </div>
            <form onSubmit={handleCreateTicket} className="space-y-3">
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject (min 3 chars)"
                className="h-9 text-xs"
                required
              />
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full h-9 rounded-md border border-gray-200 px-3 text-xs bg-white"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
                <option value="urgent">Urgent</option>
              </select>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                placeholder="Describe your issue..."
                className="w-full rounded-md border border-gray-200 px-3 py-2 text-xs"
                required
              />
              <Button
                type="submit"
                size="sm"
                disabled={submitting}
                className="gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Submit Ticket
              </Button>
            </form>

            {tickets.length > 0 && (
              <div className="pt-3 border-t border-gray-100 space-y-2 max-h-56 overflow-y-auto">
                <h4 className="text-xs font-semibold text-gray-500 uppercase">
                  Your Tickets
                </h4>
                {tickets.map((t: any) => (
                  <div
                    key={t.id}
                    className="p-3 rounded-lg bg-gray-50 border border-gray-100 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-900">
                        {t.subject}
                      </span>
                      <Badge
                        variant="outline"
                        className="text-[10px] capitalize"
                      >
                        {t.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    {(t.responses || []).map((r: any) => (
                      <p
                        key={r.id}
                        className="text-[11px] text-indigo-700 pl-2 border-l-2 border-indigo-300"
                      >
                        Admin: {r.message}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <div className="flex items-center gap-2 text-gray-900 font-semibold text-sm mb-4">
              <Keyboard className="w-4 h-4 text-gray-500" /> Builder Keyboard
              Shortcuts
            </div>
            <div className="divide-y divide-gray-100">
              {shortcuts.map(([key, desc]) => (
                <div
                  key={key}
                  className="py-2.5 flex items-center justify-between text-xs"
                >
                  <span className="text-gray-600">{desc}</span>
                  <kbd className="px-2 py-1 bg-gray-100 border border-gray-200 rounded font-mono text-[11px] text-gray-800">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
