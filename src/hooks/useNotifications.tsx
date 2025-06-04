// 4. hooks/useNotifications.tsx
// React hook for notification functionality with SSE support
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
    type === "metrics_updated"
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

interface SSEData {
  type: "count" | "update" | "new" | "heartbeat";
  count?: number;
  notification?: Notification;
  notificationId?: string;
  action?:
    | "read"
    | "unread"
    | "delete"
    | "pin"
    | "unpin"
    | "important"
    | "unimportant";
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

  // SSE related state
  const [count, setCount] = useState(0);
  const [connected, setConnected] = useState(false);
  const [sseLoading, setSseLoading] = useState(true);
  const eventSourceRef = useRef<EventSource | null>(null);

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

  // SSE Connection Management
  const connectToNotificationStream = useCallback(() => {
    if (eventSourceRef.current) {
      return; // Already connected
    }

    try {
      const eventSource = new EventSource("/api/notifications/stream");
      eventSourceRef.current = eventSource;

      eventSource.onopen = () => {
        console.log("Notification stream connected");
        setConnected(true);
        setSseLoading(false);
      };

      eventSource.onmessage = (event) => {
        try {
          const data: SSEData = JSON.parse(event.data);

          console.log("🔥 PARSED SSE DATA:", data);
          console.log("🔥 DATA TYPE:", data.type);
          console.log("🔥 DATA COUNT:", data.count);

          console.log(" i got some data from the sse: ");
          console.dir(data, { option: null });

          switch (data.type) {
            case "count":
              console.log("🔥 PROCESSING COUNT UPDATE:", data.count);
              if (typeof data.count === "number") {
                console.log("🔥 SETTING COUNT TO:", data.count);
                setCount(data.count);
              } else {
                console.log(
                  "🔥 COUNT IS NOT A NUMBER:",
                  typeof data.count,
                  data.count
                );
              }
              break;

            case "new":
              console.log("🔥 PROCESSING NEW NOTIFICATION:", data.notification);

              if (data.notification) {
                // Add new notification to the list if it matches current filters
                setNotifications((prev) => {
                  // Only add if it matches current filters and is on first page
                  if (pagination.page === 1) {
                    const notificationCategory = getNotificationCategory(
                      data.notification!.type
                    );
                    const shouldInclude =
                      (!filters.showUnreadOnly || !data.notification!.isRead) &&
                      (filters.category === "all" ||
                        notificationCategory === filters.category);

                    if (shouldInclude) {
                      return [
                        data.notification!,
                        ...prev.slice(0, pagination.limit - 1),
                      ];
                    }
                  }
                  return prev;
                });

                // Update pagination total
                setPagination((prev) => ({ ...prev, total: prev.total + 1 }));
              }
              break;

            case "update":
              console.log(
                "🔥 PROCESSING UPDATE:",
                data.notificationId,
                data.action
              );

              if (data.notificationId && data.action) {
                setNotifications(
                  (prev) =>
                    prev
                      .map((notification) => {
                        if (notification.id === data.notificationId) {
                          switch (data.action) {
                            case "read":
                              return { ...notification, isRead: true };
                            case "unread":
                              return { ...notification, isRead: false };
                            case "pin":
                              return { ...notification, isPinned: true };
                            case "unpin":
                              return { ...notification, isPinned: false };
                            case "important":
                              return { ...notification, isImportant: true };
                            case "unimportant":
                              return { ...notification, isImportant: false };
                            case "delete":
                              return null; // Will be filtered out
                            default:
                              return notification;
                          }
                        }
                        return notification;
                      })
                      .filter(Boolean) as Notification[]
                );

                // Update pagination if item was deleted
                if (data.action === "delete") {
                  setPagination((prev) => ({
                    ...prev,
                    total: Math.max(0, prev.total - 1),
                  }));
                }
              }
              break;

            case "heartbeat":
              console.log("🔥 HEARTBEAT RECEIVED");

              // Just to keep connection alive, no action needed
              break;

            default:
              console.log("🔥 UNKNOWN SSE MESSAGE TYPE:", data.type, data);
          }
        } catch (error) {
          console.error("Error parsing SSE data:", error);
        }
      };

      eventSource.onerror = (error) => {
        console.error("SSE connection error:", error);
        setConnected(false);

        // Clean up current connection
        if (eventSourceRef.current) {
          eventSourceRef.current.close();
          eventSourceRef.current = null;
        }

        // Attempt to reconnect after 5 seconds
        setTimeout(() => {
          connectToNotificationStream();
        }, 5000);
      };
    } catch (error) {
      // console.error("😭 ERROR PARSING SSE DATA:", error);
      // console.error("😭 RAW DATA THAT FAILED:", event);
      console.error("😭 Error establishing SSE connection:", error);
      setSseLoading(false);
    }
  }, [filters, pagination.page, pagination.limit]);

  // Disconnect from SSE
  const disconnectFromNotificationStream = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
      setConnected(false);
    }
  }, []);

  // Initial load and SSE setup
  useEffect(() => {
    fetchNotifications();
    connectToNotificationStream();

    return () => {
      disconnectFromNotificationStream();
    };
  }, [
    fetchNotifications,
    connectToNotificationStream,
    disconnectFromNotificationStream,
  ]);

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

        // SSE will handle the real-time update for other clients
      } catch (error) {
        console.error("Error toggling notification read status:", error);
        // Revert on failure
        fetchNotifications();
      }
    },
    [notifications, fetchNotifications]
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

      // SSE will handle the real-time update for other clients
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
        const response = await fetch("/api/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action: "pin" }),
        });

        if (!response.ok) {
          throw new Error("Failed to toggle pin status");
        }

        // SSE will handle the real-time update for other clients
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
        const response = await fetch("/api/notifications/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action: "important" }),
        });

        if (!response.ok) {
          throw new Error("Failed to toggle importance");
        }

        // SSE will handle the real-time update for other clients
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

        // SSE will handle the real-time update for other clients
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

  // Reconnect SSE manually
  const reconnectSSE = useCallback(() => {
    disconnectFromNotificationStream();
    setTimeout(() => {
      connectToNotificationStream();
    }, 1000);
  }, [disconnectFromNotificationStream, connectToNotificationStream]);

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

    // SSE functionality
    count,
    connected,
    sseLoading,
    reconnectSSE,
  };
}

// // 4. hooks/useNotifications.tsx
// // React hook for notification functionality
// import { useState, useEffect, useCallback } from "react";
// import {
//   Notification,
//   NotificationCategory,
//   NotificationFilters,
// } from "@/types/notifications";

// interface NotificationsPagination {
//   page: number;
//   limit: number;
//   total: number;
//   pages: number;
// }

// // Default filters
// const defaultFilters: NotificationFilters = {
//   showUnreadOnly: false,
//   prioritizeImportant: true,
//   showEngagementStats: true,
//   category: "all",
// };

// export function useNotifications() {
//   const [notifications, setNotifications] = useState<Notification[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);
//   const [filters, setFilters] = useState<NotificationFilters>(defaultFilters);
//   const [pagination, setPagination] = useState<NotificationsPagination>({
//     page: 1,
//     limit: 10,
//     total: 0,
//     pages: 0,
//   });

//   // Fetch notifications based on current filters and pagination
//   const fetchNotifications = useCallback(async () => {
//     setLoading(true);
//     setError(null);

//     try {
//       const queryParams = new URLSearchParams({
//         page: pagination.page.toString(),
//         limit: pagination.limit.toString(),
//         unreadOnly: filters.showUnreadOnly.toString(),
//         category: filters.category,
//       });

//       const response = await fetch(`/api/notifications?${queryParams}`);

//       if (!response.ok) {
//         throw new Error("Failed to fetch notifications");
//       }

//       const data = await response.json();
//       console.log(" printing data");
//       console.dir(data, { depth: null });
//       setNotifications(data.notifications);
//       setPagination(data.pagination);
//     } catch (err) {
//       setError(err instanceof Error ? err.message : "An error occurred");
//       setNotifications([]);
//     } finally {
//       setLoading(false);
//     }
//   }, [filters, pagination.page, pagination.limit]);

//   // Initial load
//   useEffect(() => {
//     fetchNotifications();
//   }, [fetchNotifications]);

//   // Handle filter changes
//   const updateFilters = useCallback(
//     (newFilters: Partial<NotificationFilters>) => {
//       setFilters((prev) => ({ ...prev, ...newFilters }));
//       // Reset to page 1 when filters change
//       setPagination((prev) => ({ ...prev, page: 1 }));
//     },
//     []
//   );

//   // Handle pagination
//   const changePage = useCallback((page: number) => {
//     setPagination((prev) => ({ ...prev, page }));
//   }, []);

//   // Mark a notification as read/unread
//   const toggleRead = useCallback(
//     async (id: string) => {
//       try {
//         // Find notification and toggle its read status in UI immediately
//         setNotifications((prev) =>
//           prev.map((n) => (n.id === id ? { ...n, isRead: !n.isRead } : n))
//         );

//         // Update on server
//         await fetch("/api/notifications/mark-read", {
//           method: "POST",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify({ id }),
//         });
//       } catch (error) {
//         console.error("Error toggling notification read status:", error);
//         // Revert on failure
//         fetchNotifications();
//       }
//     },
//     [fetchNotifications]
//   );

//   // Mark all notifications as read
//   const markAllAsRead = useCallback(async () => {
//     try {
//       // Update UI immediately
//       setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));

//       // Update on server
//       await fetch("/api/notifications/mark-read", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({ markAll: true }),
//       });
//     } catch (error) {
//       console.error("Error marking all notifications as read:", error);
//       // Revert on failure
//       fetchNotifications();
//     }
//   }, [fetchNotifications]);

//   // Toggle pin status
//   const togglePin = useCallback(
//     async (id: string) => {
//       try {
//         // Update UI immediately
//         setNotifications((prev) =>
//           prev.map((n) => (n.id === id ? { ...n, isPinned: !n.isPinned } : n))
//         );

//         // Update on server
//         await fetch("/api/notifications/action", {
//           method: "POST",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify({ id, action: "pin" }),
//         });
//       } catch (error) {
//         console.error("Error toggling notification pin status:", error);
//         // Revert on failure
//         fetchNotifications();
//       }
//     },
//     [fetchNotifications]
//   );

//   // Toggle importance
//   const toggleImportant = useCallback(
//     async (id: string) => {
//       try {
//         // Update UI immediately
//         setNotifications((prev) =>
//           prev.map((n) =>
//             n.id === id ? { ...n, isImportant: !n.isImportant } : n
//           )
//         );

//         // Update on server
//         await fetch("/api/notifications/action", {
//           method: "POST",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify({ id, action: "important" }),
//         });
//       } catch (error) {
//         console.error("Error toggling notification importance:", error);
//         // Revert on failure
//         fetchNotifications();
//       }
//     },
//     [fetchNotifications]
//   );

//   // Delete notification
//   const deleteNotification = useCallback(
//     async (id: string) => {
//       try {
//         // Update UI immediately
//         setNotifications((prev) => prev.filter((n) => n.id !== id));

//         // Update on server
//         await fetch("/api/notifications/action", {
//           method: "POST",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify({ id, action: "delete" }),
//         });
//       } catch (error) {
//         console.error("Error deleting notification:", error);
//         // Revert on failure
//         fetchNotifications();
//       }
//     },
//     [fetchNotifications]
//   );

//   // Refresh notifications data
//   const refresh = useCallback(() => {
//     fetchNotifications();
//   }, [fetchNotifications]);

//   return {
//     notifications,
//     loading,
//     error,
//     filters,
//     pagination,
//     updateFilters,
//     changePage,
//     toggleRead,
//     markAllAsRead,
//     togglePin,
//     toggleImportant,
//     deleteNotification,
//     refresh,
//   };
// }
