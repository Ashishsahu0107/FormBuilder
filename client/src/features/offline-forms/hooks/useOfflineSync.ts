import { useState, useEffect, useCallback } from "react";
import api from "@/shared/api/client";
import {
  getAllOfflineSubmissions,
  updateOfflineSubmission,
  deleteOfflineSubmission,
  clearSyncedOfflineSubmissions,
  type OfflineSubmissionRecord,
} from "../utils/offlineStore";

export function useOfflineSync() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [submissions, setSubmissions] = useState<OfflineSubmissionRecord[]>([]);
  const [syncing, setSyncing] = useState(false);

  const refresh = useCallback(async () => {
    const list = await getAllOfflineSubmissions();
    setSubmissions(list);
  }, []);

  const syncNow = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return { synced: 0, failed: 0 };
    }
    const all = await getAllOfflineSubmissions();
    const queue = all.filter(
      (s) =>
        s.status === "pending" || (s.status === "failed" && s.retryCount < 5),
    );
    if (queue.length === 0) return { synced: 0, failed: 0 };

    setSyncing(true);
    let synced = 0;
    let failed = 0;

    try {
      // Group by slug for batch sync
      const bySlug = new Map<string, OfflineSubmissionRecord[]>();
      for (const item of queue) {
        const arr = bySlug.get(item.slug) || [];
        arr.push(item);
        bySlug.set(item.slug, arr);
      }

      for (const [slug, group] of bySlug.entries()) {
        try {
          const res = await api.post(`/public/forms/${slug}/sync`, {
            submissions: group.map((g) => ({
              clientSubmissionId: g.clientSubmissionId,
              values: g.values,
            })),
          });
          const results: {
            clientSubmissionId: string;
            status: "synced" | "duplicate" | "failed";
            referenceNumber?: string;
            error?: string;
          }[] = res.data?.data?.results || [];

          for (const r of results) {
            const orig = group.find(
              (g) => g.clientSubmissionId === r.clientSubmissionId,
            );
            if (r.status === "synced" || r.status === "duplicate") {
              synced += 1;
              await updateOfflineSubmission(r.clientSubmissionId, {
                status: "synced",
                referenceNumber: r.referenceNumber,
                syncedAt: new Date().toISOString(),
                lastError: undefined,
              });
            } else {
              failed += 1;
              await updateOfflineSubmission(r.clientSubmissionId, {
                status: "failed",
                retryCount: (orig?.retryCount || 0) + 1,
                lastError: r.error || "Sync failed",
              });
            }
          }
        } catch (err: any) {
          for (const g of group) {
            failed += 1;
            await updateOfflineSubmission(g.clientSubmissionId, {
              status: "failed",
              retryCount: (g.retryCount || 0) + 1,
              lastError:
                err?.response?.data?.message || err?.message || "Network error",
            });
          }
        }
      }
    } finally {
      setSyncing(false);
      await refresh();
    }

    return { synced, failed };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    void getAllOfflineSubmissions().then((list) => {
      if (active) setSubmissions(list);
    });
    const handleOnline = () => {
      setIsOnline(true);
      syncNow();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncNow]);

  const removeItem = async (id: string) => {
    await deleteOfflineSubmission(id);
    await refresh();
  };

  const clearSynced = async () => {
    await clearSyncedOfflineSubmissions();
    await refresh();
  };

  return {
    isOnline,
    syncing,
    submissions,
    pendingCount: submissions.filter((s) => s.status === "pending").length,
    failedCount: submissions.filter((s) => s.status === "failed").length,
    syncedCount: submissions.filter((s) => s.status === "synced").length,
    refresh,
    syncNow,
    removeItem,
    clearSynced,
  };
}
