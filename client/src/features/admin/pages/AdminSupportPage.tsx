import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Send, Megaphone } from "lucide-react";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { SkeletonCardGrid } from "@/shared/components/ui/skeleton";
import { adminService } from "@/features/admin/api/admin.service";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";

export function AdminSupportPage() {
  const [annTitle, setAnnTitle] = useState("");
  const [annMsg, setAnnMsg] = useState("");
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-tickets"],
    queryFn: () => adminService.getTickets(),
  });

  const tickets = data?.data.data || [];

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMsg.trim()) return;
    const res = await adminService.sendAnnouncement(
      annTitle.trim(),
      annMsg.trim(),
    );
    setAnnTitle("");
    setAnnMsg("");
    toast.success(`Announcement sent to ${res.data.data.sent} users`);
  };

  const handleRespond = async (ticketId: string) => {
    const msg = replyMap[ticketId]?.trim();
    if (!msg) return;
    await adminService.respondToTicket(ticketId, msg);
    setReplyMap((p) => ({ ...p, [ticketId]: "" }));
    toast.success("Response sent");
    refetch();
  };

  return (
    <AdminLayout title="Support & Announcements">
      <div className="space-y-6">
        <form
          onSubmit={handleSendAnnouncement}
          className="bg-white p-5 rounded-xl border border-gray-200 space-y-3"
        >
          <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-indigo-600" /> Broadcast Platform
            Announcement
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Input
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement title..."
              className="h-9 text-xs"
            />
            <Input
              value={annMsg}
              onChange={(e) => setAnnMsg(e.target.value)}
              placeholder="Message to all active users..."
              className="h-9 text-xs md:col-span-2"
            />
          </div>
          <Button type="submit" size="sm" className="gap-1.5">
            <Send className="w-3.5 h-3.5" /> Send Announcement
          </Button>
        </form>

        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-gray-900">
            Support Tickets ({tickets.length})
          </h3>
          {isLoading ? (
            <SkeletonCardGrid count={3} columnsClass="grid-cols-1" />
          ) : (
            tickets.map((t: any) => (
              <div
                key={t.id}
                className="bg-white p-5 rounded-xl border border-gray-200 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-gray-900">
                      {t.subject}
                    </h4>
                    <p className="text-xs text-gray-500">
                      From: {t.userId?.name || t.userId} ({t.userId?.email})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs uppercase">
                      {t.priority}
                    </Badge>
                    <select
                      value={t.status}
                      onChange={async (e) => {
                        await adminService.updateTicket(t.id, {
                          status: e.target.value,
                        });
                        refetch();
                      }}
                      className="h-7 rounded border border-gray-200 px-2 text-xs bg-white"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                </div>
                <p className="text-xs text-gray-700 bg-gray-50 p-3 rounded-lg">
                  {t.message}
                </p>

                {(t.responses || []).map((r: any) => (
                  <div
                    key={r.id}
                    className="pl-4 border-l-2 border-indigo-300 text-xs space-y-0.5"
                  >
                    <p className="text-gray-800">{r.message}</p>
                    <p className="text-[10px] text-gray-400">
                      {r.authorName} ({r.authorRole})
                    </p>
                  </div>
                ))}

                <div className="flex gap-2">
                  <Input
                    value={replyMap[t.id] || ""}
                    onChange={(e) =>
                      setReplyMap((p) => ({ ...p, [t.id]: e.target.value }))
                    }
                    placeholder="Write admin response..."
                    className="h-8 text-xs"
                  />
                  <Button
                    size="sm"
                    onClick={() => handleRespond(t.id)}
                    className="h-8 text-xs"
                  >
                    Reply
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
