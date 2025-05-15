// 4. hooks/useNotifications.tsx
// React hook for notification functionality
import { useState, useEffect, useCallback } from "react";
import {
  Notification,
  NotificationCategory,
  NotificationFilters,
} from "@/lib/types/notifications";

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
      console.log(" printing data");
      console.dir(data, { depth: null });
      setNotifications(data.notifications);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.page, pagination.limit]);

  // Initial load
  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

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
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: !n.isRead } : n))
        );

        // Update on server
        await fetch("/api/notifications/mark-read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
      } catch (error) {
        console.error("Error toggling notification read status:", error);
        // Revert on failure
        fetchNotifications();
      }
    },
    [fetchNotifications]
  );

  // Mark all notifications as read
  const markAllAsRead = useCallback(async () => {
    try {
      // Update UI immediately
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));

      // Update on server
      await fetch("/api/notifications/mark-read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      // Revert on failure
      fetchNotifications();
    }
  }, [fetchNotifications]);

  // Toggle pin status
  const togglePin = useCallback(
    async (id: string) => {
      try {
        // Update UI immediately
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isPinned: !n.isPinned } : n))
        );

        // Update on server
        await fetch("/api/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action: "pin" }),
        });
      } catch (error) {
        console.error("Error toggling notification pin status:", error);
        // Revert on failure
        fetchNotifications();
      }
    },
    [fetchNotifications]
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
        await fetch("/api/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action: "important" }),
        });
      } catch (error) {
        console.error("Error toggling notification importance:", error);
        // Revert on failure
        fetchNotifications();
      }
    },
    [fetchNotifications]
  );

  // Delete notification
  const deleteNotification = useCallback(
    async (id: string) => {
      try {
        // Update UI immediately
        setNotifications((prev) => prev.filter((n) => n.id !== id));

        // Update on server
        await fetch("/api/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action: "delete" }),
        });
      } catch (error) {
        console.error("Error deleting notification:", error);
        // Revert on failure
        fetchNotifications();
      }
    },
    [fetchNotifications]
  );

  // Refresh notifications data
  const refresh = useCallback(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return {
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
  };
}
