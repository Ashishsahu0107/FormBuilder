import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  X,
  Clock,
  RefreshCw,
  ArrowRight,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { Drawer } from "@/shared/components/ui/drawer";
import { Badge } from "@/shared/components/ui/badge";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";
import type { NotificationItem } from "@/features/notifications/types/notifications.types";

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  userId?: string;
}

function getNotificationIcon(type: NotificationItem["type"]) {
  switch (type) {
    case "success":
      return {
        icon: CheckCircle2,
        classes: "bg-emerald-50 text-emerald-600 border-emerald-200",
      };
    case "warning":
      return {
        icon: AlertTriangle,
        classes: "bg-amber-50 text-amber-600 border-amber-200",
      };
    case "error":
      return {
        icon: XCircle,
        classes: "bg-red-50 text-red-600 border-red-200",
      };
    default:
      return {
        icon: Info,
        classes: "bg-blue-50 text-blue-600 border-blue-100",
      };
  }
}

export function NotificationDrawer({
  open,
  onClose,
  userId,
}: NotificationDrawerProps) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");
  const listRef = useRef<HTMLDivElement>(null);

  const {
    notifications,
    unreadCount,
    isLoading,
    isError,
    isRefetching,
    refetch,
    markRead,
    markAllRead,
    isMarkingAllRead,
  } = useNotifications(userId);

  const visibleNotifications =
    activeTab === "unread"
      ? notifications.filter((n) => !n.read)
      : notifications;

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.read) {
      await markRead(item.id);
    }
    if (item.link) {
      onClose();
      navigate(item.link);
    }
  };

  const handleViewAll = () => {
    setActiveTab("all");
    listRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    refetch();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      ariaLabel="Notifications"
      className="bg-white border-l border-gray-200 text-gray-900"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3 shrink-0 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-gray-900">
                Notifications
              </h2>
              {unreadCount > 0 && (
                <Badge
                  variant="primary"
                  className="rounded-full px-2 py-0 text-[10px]"
                >
                  {unreadCount}
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-gray-500">
              Workspace alerts &amp; form updates
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={isMarkingAllRead}
              onClick={() => markAllRead()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-blue-600 hover:bg-blue-50 disabled:opacity-50 transition-colors"
            >
              {isMarkingAllRead ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCheck className="w-3.5 h-3.5" />
              )}
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-5 py-3 border-b border-gray-100 shrink-0 bg-white">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-gray-100 border border-gray-200/60">
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`py-1.5 px-3 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 ${
              activeTab === "all"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            All
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                activeTab === "all"
                  ? "bg-white/20 text-white"
                  : "bg-white text-gray-600 border border-gray-200/70"
              }`}
            >
              {notifications.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("unread")}
            className={`py-1.5 px-3 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 ${
              activeTab === "unread"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Unread
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                activeTab === "unread"
                  ? "bg-white/20 text-white"
                  : "bg-white text-gray-600 border border-gray-200/70"
              }`}
            >
              {unreadCount}
            </span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50/60 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 rounded-xl bg-gray-100 border border-gray-200/60 animate-pulse"
            />
          ))
        ) : isError ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
            <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mb-3">
              <XCircle className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-gray-900">
              Failed to load notifications
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Please check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-gray-50 border border-gray-200 text-xs font-medium text-gray-700 shadow-xs transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        ) : visibleNotifications.length > 0 ? (
          visibleNotifications.map((n) => {
            const meta = getNotificationIcon(n.type);
            const Icon = meta.icon;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => handleNotificationClick(n)}
                className={`group w-full text-left rounded-xl p-4 border transition-all flex items-start gap-3.5 ${
                  !n.read
                    ? "bg-white border-gray-200 border-l-4 border-l-blue-600 shadow-xs hover:shadow-md hover:border-blue-200"
                    : "bg-white border-gray-200/80 hover:border-blue-200 hover:shadow-sm"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.classes}`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`text-[13px] font-semibold leading-snug truncate ${
                        !n.read ? "text-gray-900" : "text-gray-800"
                      }`}
                    >
                      {n.title}
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!n.read && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-600 border border-blue-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                          New
                        </span>
                      )}
                      {n.link && (
                        <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all" />
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-gray-600 mt-1 line-clamp-2 leading-relaxed">
                    {n.message}
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between gap-2 text-[11px] text-gray-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
                      {n.type}
                    </span>
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
            <div className="w-12 h-12 rounded-2xl bg-white border border-gray-200 text-gray-400 flex items-center justify-center mb-3 shadow-xs">
              <Bell className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-gray-900">
              {activeTab === "unread"
                ? "You're all caught up"
                : "No notifications yet"}
            </p>
            <p className="text-xs text-gray-500 mt-1 max-w-[240px]">
              {activeTab === "unread"
                ? "Every notification in your workspace has been read."
                : "New form submissions and workspace updates will appear here."}
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-3.5 border-t border-gray-100 bg-white flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={handleViewAll}
          disabled={isRefetching}
          className="w-full py-2 px-3 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 text-xs font-medium text-gray-700 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
        >
          {isRefetching ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <ArrowRight className="w-3.5 h-3.5" />
          )}
          View All Notifications
        </button>
      </div>
    </Drawer>
  );
}
