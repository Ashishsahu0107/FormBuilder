import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationsService } from "../api/notifications.service";

export const notificationKeys = {
  all: (userId?: string) => ["dashboard-notifications", userId] as const,
};

export function useNotifications(userId?: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: notificationKeys.all(userId),
    queryFn: () => notificationsService.getAll(),
    enabled: !!userId,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsService.markRead(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) }),
  });

  const markAllRead = useMutation({
    mutationFn: () => notificationsService.markAllRead(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) }),
  });

  return {
    notifications: query.data?.data.data.notifications || [],
    unreadCount: query.data?.data.data.unreadCount || 0,
    isLoading: query.isLoading,
    isError: query.isError,
    isRefetching: query.isRefetching,
    refetch: query.refetch,
    markRead: markRead.mutateAsync,
    markAllRead: markAllRead.mutateAsync,
    isMarkingRead: markRead.isPending,
    isMarkingAllRead: markAllRead.isPending,
  };
}
