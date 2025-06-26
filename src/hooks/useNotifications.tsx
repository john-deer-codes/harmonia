// 4. hooks/useNotifications.tsx
// React hook for notification functionality with polling instead of SSE
import { useState, useEffect, useCallback, useRef } from "react";
import {
  Notification,
  NotificationCategory,
  NotificationFilters,
  NotificationType,
} from "@/types/notifications";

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

// Default filters
const defaultFilters: NotificationFilters = {
  showUnreadOnly: false,
  prioritizeImportant: true,
  showEngagementStats: true,
  category: "all",
};

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<NotificationFilters>(defaultFilters);
  const [pagination, setPagination] = useState<NotificationsPagination>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  });

  // Polling related state
  const [count, setCount] = useState(0);
  const [connected, setConnected] = useState(false);
  const [pollingLoading, setPollingLoading] = useState(true);
  const pollingInterval = useRef<NodeJS.Timeout | null>(null);

  // Fetch notifications based on current filters and pagination
  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const queryParams = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        unreadOnly: filters.showUnreadOnly.toString(),
        category: filters.category,
      });

      const response = await fetch(`/api/notifications?${queryParams}`);

      if (!response.ok) {
        throw new Error("Failed to fetch notifications");
      }

      const data = await response.json();
      setNotifications(data.notifications);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.page, pagination.limit]);

  // Fetch notification count via polling
  const fetchNotificationCount = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications/stream");

      if (!response.ok) {
        throw new Error("Failed to fetch notification count");
      }

      const data = await response.json();

      if (typeof data.count === "number") {
        setCount(data.count);
        setConnected(true);
        setPollingLoading(false);
      }
    } catch (error) {
      console.error("Error fetching notification count:", error);
      setConnected(false);
      // Don't set loading to false on error to keep trying
    }
  }, []);

  // Start polling for notification count
  const startPolling = useCallback(() => {
    // Initial fetch
    fetchNotificationCount();

    // Set up polling every 30 seconds (or adjust as needed)
    pollingInterval.current = setInterval(() => {
      fetchNotificationCount();
    }, 30000); // 30 seconds

    // console.log("Started notification count polling");
  }, [fetchNotificationCount]);

  // Stop polling
  const stopPolling = useCallback(() => {
    if (pollingInterval.current) {
      clearInterval(pollingInterval.current);
      pollingInterval.current = null;
      setConnected(false);
      console.log("Stopped notification count polling");
    }
  }, []);

  // Initial load and polling setup
  useEffect(() => {
    fetchNotifications();
    startPolling();

    // Cleanup on unmount
    return () => {
      stopPolling();
    };
  }, [fetchNotifications, startPolling, stopPolling]);

  // Handle filter changes
  const updateFilters = useCallback(
    (newFilters: Partial<NotificationFilters>) => {
      setFilters((prev) => ({ ...prev, ...newFilters }));
      // Reset to page 1 when filters change
      setPagination((prev) => ({ ...prev, page: 1 }));
    },
    []
  );

  // Handle pagination
  const changePage = useCallback((page: number) => {
    setPagination((prev) => ({ ...prev, page }));
  }, []);

  // Mark a notification as read/unread
  const toggleRead = useCallback(
    async (id: string) => {
      try {
        // Find notification and toggle its read status in UI immediately
        const notification = notifications.find((n) => n.id === id);
        if (!notification) return;

        const newReadStatus = !notification.isRead;

        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: newReadStatus } : n))
        );

        // Update on server
        const response = await fetch("/api/notifications/mark-read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });

        if (!response.ok) {
          throw new Error("Failed to update notification");
        }

        // Fetch updated count after marking as read
        fetchNotificationCount();
      } catch (error) {
        console.error("Error toggling notification read status:", error);
        // Revert on failure
        fetchNotifications();
      }
    },
    [notifications, fetchNotifications, fetchNotificationCount]
  );

  // Mark all notifications as read
  const markAllAsRead = useCallback(async () => {
    try {
      // Update UI immediately
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));

      // Update on server
      const response = await fetch("/api/notifications/mark-read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });

      if (!response.ok) {
        throw new Error("Failed to mark all as read");
      }

      // Fetch updated count after marking all as read
      fetchNotificationCount();
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      // Revert on failure
      fetchNotifications();
    }
  }, [fetchNotifications, fetchNotificationCount]);

  // Toggle pin status
  const togglePin = useCallback(
    async (id: string) => {
      try {
        // Update UI immediately
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isPinned: !n.isPinned } : n))
        );

        // Update on server
        const response = await fetch("/api/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action: "pin" }),
        });

        if (!response.ok) {
          throw new Error("Failed to toggle pin status");
        }

        // Fetch updated count after pin toggle
        fetchNotificationCount();
      } catch (error) {
        console.error("Error toggling notification pin status:", error);
        // Revert on failure
        fetchNotifications();
      }
    },
    [fetchNotifications, fetchNotificationCount]
  );

  // Toggle importance
  const toggleImportant = useCallback(
    async (id: string) => {
      try {
        // Update UI immediately
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === id ? { ...n, isImportant: !n.isImportant } : n
          )
        );

        // Update on server
        const response = await fetch("/api/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action: "important" }),
        });

        if (!response.ok) {
          throw new Error("Failed to toggle importance");
        }

        // Fetch updated count after importance toggle
        fetchNotificationCount();
      } catch (error) {
        console.error("Error toggling notification importance:", error);
        // Revert on failure
        fetchNotifications();
      }
    },
    [fetchNotifications, fetchNotificationCount]
  );

  // Delete notification
  const deleteNotification = useCallback(
    async (id: string) => {
      try {
        // Update UI immediately
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        setPagination((prev) => ({
          ...prev,
          total: Math.max(0, prev.total - 1),
        }));

        // Update on server
        const response = await fetch("/api/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action: "delete" }),
        });

        if (!response.ok) {
          throw new Error("Failed to delete notification");
        }

        // Fetch updated count after deletion
        fetchNotificationCount();
      } catch (error) {
        console.error("Error deleting notification:", error);
        // Revert on failure
        fetchNotifications();
      }
    },
    [fetchNotifications, fetchNotificationCount]
  );

  // Refresh notifications data
  const refresh = useCallback(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return {
    // Original functionality
    notifications,
    loading,
    error,
    filters,
    pagination,
    updateFilters,
    changePage,
    toggleRead,
    markAllAsRead,
    togglePin,
    toggleImportant,
    deleteNotification,
    refresh,

    // Polling functionality
    count,
    connected,
    pollingLoading,
  };
}
