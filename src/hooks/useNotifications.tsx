// 4. hooks/useNotifications.tsx
// Enhanced React hook for multi-platform notification functionality
"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  Notification,
  NotificationCategory,
  NotificationFilters,
  NotificationProvider,
  NotificationStats,
  NotificationType,
} from "@/types/notifications";
import { PaginatedResponse } from "@/lib/db/services";

// Helper function to map notification types to categories
function getNotificationCategory(type: NotificationType): NotificationCategory {
  if (
    type.startsWith("campaign_") ||
    type === "creator_joined" ||
    type === "payment_processed" ||
    type === "bonus_paid" ||
    type === "funds_reclaimed"
  ) {
    return "campaigns";
  }

  if (
    type.startsWith("content_") ||
    type.startsWith("revision_") ||
    type === "metrics_updated" ||
    type === "draft_comment" ||
    type === "comment_reply"
  ) {
    return "content";
  }

  if (
    type.startsWith("auction_") ||
    type.startsWith("slot_") ||
    type.startsWith("bid_") ||
    type === "outbid" ||
    type === "content_delivered" ||
    type === "delivery_confirmed"
  ) {
    return "auctions";
  }

  if (type.startsWith("team_")) {
    return "teams";
  }

  // Default to campaigns for account, dispute, etc.
  return "campaigns";
}

interface NotificationsPagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

interface NotificationsResponse {
  success: boolean;
  data: Notification[];
  pagination: NotificationsPagination;
}

interface CountResponse {
  success: boolean;
  count: number;
  timestamp: number;
  filters: any;
  stats?: NotificationStats;
}

// Default filters
const defaultFilters: NotificationFilters = {
  showUnreadOnly: false,
  prioritizeImportant: true,
  showEngagementStats: true,
  category: "all",
};

interface UseNotificationsOptions {
  refreshInterval?: number;
  autoRefresh?: boolean;
}

interface UseNotificationsReturn {
  notifications: Notification[];
  loading: boolean;
  error: string | null;
  pagination: {
    page: number;
    pages: number;
    total: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  stats: NotificationStats | null;
  count: number;
  connected: boolean;
  refresh: () => Promise<void>;
  toggleRead: (ids: string[]) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  togglePin: (ids: string[]) => Promise<void>;
  toggleImportant: (ids: string[]) => Promise<void>;
  deleteNotification: (ids: string[]) => Promise<void>;
}

export const useNotifications = (
  options: UseNotificationsOptions = {}
): UseNotificationsReturn => {
  const { refreshInterval = 30000, autoRefresh = true } = options;

  const searchParams = useSearchParams();

  // Default stats object to avoid null checks in UI
  const zeroStats: NotificationStats = {
    total: 0,
    unread: 0,
    important: 0,
    pinned: 0,
    byProvider: {
      twitter: 0,
      linkedIn: 0,
      tiktok: 0,
      instagram: 0,
      facebook: 0,
      system: 0,
    },
    byCategory: {
      all: 0,
      campaigns: 0,
      content: 0,
      auctions: 0,
      teams: 0,
      social: 0,
      mentions: 0,
      system: 0,
    },
    recentActivity: {
      today: 0,
      thisWeek: 0,
      thisMonth: 0,
    },
  };

  // State
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
    hasNext: false,
    hasPrev: false,
  });
  const [stats, setStats] = useState<NotificationStats>(zeroStats);
  const [count, setCount] = useState(0);
  const [connected, setConnected] = useState(true);

  // Get current filters from URL params
  const getCurrentFilters = useCallback(() => {
    return {
      provider: searchParams.get("provider") || undefined,
      socialAccountId: searchParams.get("socialAccountId") || undefined,
      teamId: searchParams.get("teamId") || undefined,
      campaignId: searchParams.get("campaignId") || undefined,
      category: (searchParams.get("category") as NotificationCategory) || "all",
      unreadOnly: searchParams.get("unreadOnly") === "true",
      important: searchParams.get("important") === "true",
      page: parseInt(searchParams.get("page") || "1"),
      limit: parseInt(searchParams.get("limit") || "20"),
    };
  }, [searchParams]);

  // Fetch notifications
  const fetchNotifications = useCallback(async () => {
    try {
      setError(null);

      const filters = getCurrentFilters();
      const params = new URLSearchParams();

      // Add filters to params
      if (filters.provider) params.set("provider", filters.provider);
      if (filters.socialAccountId)
        params.set("socialAccountId", filters.socialAccountId);
      if (filters.teamId) params.set("teamId", filters.teamId);
      if (filters.campaignId) params.set("campaignId", filters.campaignId);
      if (filters.category !== "all") params.set("category", filters.category);
      if (filters.unreadOnly) params.set("unreadOnly", "true");
      if (filters.important) params.set("important", "true");
      params.set("page", filters.page.toString());
      params.set("limit", filters.limit.toString());

      const response = await fetch(
        `/api/users/notifications?${params.toString()}`
      );

      if (!response.ok) {
        throw new Error(
          `Failed to fetch notifications: ${response.statusText}`
        );
      }

      const data: PaginatedResponse<Notification> = await response.json();

      setNotifications(data.data);
      setPagination({
        page: data.pagination.page,
        pages: data.pagination.totalPages,
        total: data.pagination.total,
        hasNext: data.pagination.hasNext,
        hasPrev: data.pagination.hasPrev,
      });

      setConnected(true);
    } catch (err) {
      console.error("Error fetching notifications:", err);
      setError(
        err instanceof Error ? err.message : "Failed to fetch notifications"
      );
      setConnected(false);
    } finally {
      setLoading(false);
    }
  }, [getCurrentFilters]);

  // Fetch notification count
  const fetchCount = useCallback(async () => {
    try {
      const filters = getCurrentFilters();
      const params = new URLSearchParams();

      if (filters.provider) params.set("provider", filters.provider);
      if (filters.socialAccountId)
        params.set("socialAccountId", filters.socialAccountId);
      if (filters.teamId) params.set("teamId", filters.teamId);
      if (filters.campaignId) params.set("campaignId", filters.campaignId);
      if (filters.category !== "all") params.set("category", filters.category);

      const response = await fetch(
        `/api/users/notifications/count?${params.toString()}`
      );

      if (response.ok) {
        const data = await response.json();
        setCount(data.count);
      }
    } catch (err) {
      console.error("Error fetching notification count:", err);
    }
  }, [getCurrentFilters]);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const filters = getCurrentFilters();
      const params = new URLSearchParams();

      if (filters.provider) params.set("provider", filters.provider);
      if (filters.socialAccountId)
        params.set("socialAccountId", filters.socialAccountId);
      if (filters.teamId) params.set("teamId", filters.teamId);
      if (filters.campaignId) params.set("campaignId", filters.campaignId);

      const response = await fetch(
        `/api/users/notifications/stats?${params.toString()}`
      );

      if (response.ok) {
        const data = await response.json();
        // Ensure we always have a fully-defined stats object
        setStats(
          data && typeof data.total === "number"
            ? { ...zeroStats, ...data }
            : zeroStats
        );
      } else {
        setStats(zeroStats);
      }
    } catch (err) {
      console.error("Error fetching notification stats:", err);
      setStats(zeroStats);
    }
  }, [getCurrentFilters]);

  // Refresh all data
  const refresh = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchNotifications(), fetchCount(), fetchStats()]);
  }, [fetchNotifications, fetchCount, fetchStats]);

  // Optimistic updates helper
  const updateNotificationsOptimistic = useCallback(
    (ids: string[], updateFn: (notification: Notification) => Notification) => {
      setNotifications((prevNotifications) =>
        prevNotifications.map((notification) =>
          ids.includes(notification.id) ? updateFn(notification) : notification
        )
      );
    },
    []
  );

  // Toggle read status
  const toggleRead = useCallback(
    async (ids: string[]) => {
      try {
        // Optimistic update
        updateNotificationsOptimistic(ids, (notification) => ({
          ...notification,
          isRead: !notification.isRead,
        }));

        const response = await fetch("/api/users/notifications/mark-read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });

        if (!response.ok) {
          // Revert optimistic update on error
          updateNotificationsOptimistic(ids, (notification) => ({
            ...notification,
            isRead: !notification.isRead,
          }));
          throw new Error("Failed to update read status");
        }

        // Update count
        await fetchCount();
      } catch (err) {
        console.error("Error toggling read status:", err);
        setError(
          err instanceof Error ? err.message : "Failed to update notification"
        );
      }
    },
    [updateNotificationsOptimistic, fetchCount]
  );

  // Mark all as read
  const markAllAsRead = useCallback(async () => {
    try {
      const response = await fetch("/api/users/notifications/mark-read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });

      if (!response.ok) {
        throw new Error("Failed to mark all as read");
      }

      // Refresh data
      await refresh();
    } catch (err) {
      console.error("Error marking all as read:", err);
      setError(
        err instanceof Error ? err.message : "Failed to mark all as read"
      );
    }
  }, [refresh]);

  // Toggle pin status
  const togglePin = useCallback(
    async (ids: string[]) => {
      try {
        // Optimistic update
        updateNotificationsOptimistic(ids, (notification) => ({
          ...notification,
          isPinned: !notification.isPinned,
        }));

        const response = await fetch("/api/users/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "pin",
            id: ids[0], // Only single id allowed for pin
          }),
        });

        if (!response.ok) {
          // Revert optimistic update on error
          updateNotificationsOptimistic(ids, (notification) => ({
            ...notification,
            isPinned: !notification.isPinned,
          }));
          throw new Error("Failed to update pin status");
        }
      } catch (err) {
        console.error("Error toggling pin status:", err);
        setError(
          err instanceof Error ? err.message : "Failed to update notification"
        );
      }
    },
    [updateNotificationsOptimistic]
  );

  // Toggle important status
  const toggleImportant = useCallback(
    async (ids: string[]) => {
      try {
        // Optimistic update
        updateNotificationsOptimistic(ids, (notification) => ({
          ...notification,
          isImportant: !notification.isImportant,
        }));

        const response = await fetch("/api/users/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "important",
            id: ids[0], // Only single id allowed for important
          }),
        });

        if (!response.ok) {
          // Revert optimistic update on error
          updateNotificationsOptimistic(ids, (notification) => ({
            ...notification,
            isImportant: !notification.isImportant,
          }));
          throw new Error("Failed to update importance status");
        }
      } catch (err) {
        console.error("Error toggling importance status:", err);
        setError(
          err instanceof Error ? err.message : "Failed to update notification"
        );
      }
    },
    [updateNotificationsOptimistic]
  );

  // Delete notifications
  const deleteNotification = useCallback(
    async (ids: string[]) => {
      try {
        // Optimistic update - remove from UI
        setNotifications((prevNotifications) =>
          prevNotifications.filter(
            (notification) => !ids.includes(notification.id)
          )
        );

        const response = await fetch("/api/users/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "delete",
            ids, // Bulk delete allowed
          }),
        });

        if (!response.ok) {
          // Revert optimistic update on error
          await fetchNotifications();
          throw new Error("Failed to delete notifications");
        }

        // Update count and stats
        await Promise.all([fetchCount(), fetchStats()]);
      } catch (err) {
        console.error("Error deleting notifications:", err);
        setError(
          err instanceof Error ? err.message : "Failed to delete notifications"
        );
      }
    },
    [fetchNotifications, fetchCount, fetchStats]
  );

  // Initial fetch
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      if (!loading) {
        fetchNotifications();
        fetchCount();
      }
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval, loading, fetchNotifications, fetchCount]);

  return {
    notifications,
    loading,
    error,
    pagination,
    stats,
    count,
    connected,
    refresh,
    toggleRead,
    markAllAsRead,
    togglePin,
    toggleImportant,
    deleteNotification,
  };
};
