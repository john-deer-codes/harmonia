// app/notifications/page.tsx
"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  Filter,
  RefreshCw,
  Settings,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/utils/ts-merge";
import { useRouter } from "next/navigation";
import { NotificationItem } from "@/components/NotificationItem";
import { useNotifications } from "@/hooks/useNotifications";
import { NotificationCategory } from "@/lib/types/notifications";

const NotificationsPage = () => {
  const {
    notifications,
    loading,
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
  } = useNotifications();

  const [filterOpen, setFilterOpen] = useState(false);
  const router = useRouter();

  const tabs = [
    { id: "all" as NotificationCategory, label: "All", icon: Bell },
    {
      id: "campaigns" as NotificationCategory,
      label: "Campaigns",
      icon: () => <span className="h-4 w-4 i-lucide-briefcase" />,
    },
    {
      id: "content" as NotificationCategory,
      label: "Content",
      icon: () => <span className="h-4 w-4 i-lucide-file-text" />,
    },
    {
      id: "auctions" as NotificationCategory,
      label: "Auctions",
      icon: () => <span className="h-4 w-4 i-lucide-shopping-bag" />,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      {/* Background Gradient Animation */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-900/10 via-blue-800/5 to-blue-700/5 pointer-events-none" />

      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-neutral-800 bg-black bg-opacity-80 backdrop-blur-md">
        <div className="mx-auto max-w-3xl px-4">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center">
              <button
                onClick={() => router.back()}
                className="mr-4 rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-blue-400 transition-colors"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <motion.h1
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
                className="text-xl font-bold text-white"
              >
                Notifications
              </motion.h1>
            </div>
            <div className="flex items-center space-x-3">
              <motion.button
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
                onClick={() => setFilterOpen(!filterOpen)}
                className={cn(
                  "rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-blue-400 transition-colors",
                  filterOpen && "bg-neutral-800 text-blue-400"
                )}
                aria-label="Filter notifications"
              >
                <Filter className="h-5 w-5" />
              </motion.button>
              <motion.button
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.2 }}
                onClick={refresh}
                className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-blue-400 transition-colors"
                disabled={loading}
                aria-label="Refresh notifications"
              >
                <RefreshCw
                  className={cn("h-5 w-5", loading && "animate-spin")}
                />
              </motion.button>
              <motion.button
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.3 }}
                className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-blue-400 transition-colors"
                aria-label="Notification settings"
                onClick={() => router.push("/notifications/settings")}
              >
                <Settings className="h-5 w-5" />
              </motion.button>
            </div>
          </div>

          {/* Filter Panel */}
          {filterOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-neutral-800 py-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="text-neutral-300 text-sm">
                    Show unread only
                  </div>
                </div>
                <Switch
                  checked={filters.showUnreadOnly}
                  onCheckedChange={(checked) =>
                    updateFilters({ showUnreadOnly: checked })
                  }
                  className="data-[state=checked]:bg-blue-500"
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="text-neutral-300 text-sm">
                    Prioritize important
                  </div>
                </div>
                <Switch
                  checked={filters.prioritizeImportant}
                  onCheckedChange={(checked) =>
                    updateFilters({ prioritizeImportant: checked })
                  }
                  className="data-[state=checked]:bg-blue-500"
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="text-neutral-300 text-sm">
                    Show engagement stats
                  </div>
                </div>
                <Switch
                  checked={filters.showEngagementStats}
                  onCheckedChange={(checked) =>
                    updateFilters({ showEngagementStats: checked })
                  }
                  className="data-[state=checked]:bg-blue-500"
                />
              </div>
            </motion.div>
          )}

          {/* Tabs */}
          <div className="flex border-b border-neutral-800">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => updateFilters({ category: tab.id })}
                className={cn(
                  "flex-1 py-3 text-sm font-medium hover:bg-neutral-900/50 flex items-center justify-center gap-2 transition-all",
                  filters.category === tab.id
                    ? "border-b-2 border-blue-500 text-white rounded-none"
                    : "text-neutral-400"
                )}
              >
                <tab.icon />
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 relative">
        <div className="mx-auto max-w-3xl divide-y divide-neutral-800">
          {/* Action buttons */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="flex items-center justify-between px-4 py-3 bg-black/40 backdrop-blur-sm"
          >
            <Button
              onClick={markAllAsRead}
              variant="ghost"
              className="text-xs font-medium text-blue-400 hover:bg-blue-900/20 hover:text-blue-300"
              size="sm"
            >
              <CheckCircle className="mr-1 h-3 w-3" />
              Mark all as read
            </Button>

            <div className="text-xs text-neutral-500">
              {notifications.length} notification
              {notifications.length !== 1 ? "s" : ""}
            </div>
          </motion.div>

          {/* Notifications list */}
          {loading ? (
            <div className="flex justify-center items-center py-20">
              <RefreshCw className="h-8 w-8 text-blue-500 animate-spin" />
            </div>
          ) : notifications.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="flex flex-col items-center justify-center py-16 text-center px-4"
            >
              <div className="rounded-full bg-neutral-900/70 p-6 mb-4">
                <Bell className="h-8 w-8 text-neutral-600" />
              </div>
              <h2 className="mb-2 text-xl font-bold text-white">
                No notifications
              </h2>
              <p className="text-sm text-neutral-400 max-w-md">
                {filters.category === "all"
                  ? "When you have notifications, they'll show up here."
                  : `No ${filters.category} notifications found. Try checking the All tab.`}
              </p>
              {filters.showUnreadOnly && (
                <Button
                  onClick={() =>
                    updateFilters({
                      showUnreadOnly: false,
                    })
                  }
                  variant="outline"
                  className="mt-4 text-sm border-neutral-700 hover:border-blue-500 hover:bg-blue-900/20"
                  size="sm"
                >
                  Show all notifications
                </Button>
              )}
            </motion.div>
          ) : (
            <ul className="divide-y divide-neutral-800">
              {notifications.map((notification, index) => (
                <motion.li
                  key={notification.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                >
                  <NotificationItem
                    notification={notification}
                    onToggleRead={toggleRead}
                    onTogglePin={togglePin}
                    onToggleImportant={toggleImportant}
                    onDelete={deleteNotification}
                    showEngagementStats={filters.showEngagementStats}
                  />
                </motion.li>
              ))}
            </ul>
          )}

          {/* Pagination */}
          {notifications.length > 0 && (
            <div className="flex items-center justify-center py-4 px-4">
              <Button
                variant="outline"
                className="rounded-l-md border-neutral-800 hover:bg-neutral-900 hover:border-neutral-700"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => changePage(pagination.page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="px-4 text-sm text-neutral-400">
                Page {pagination.page} of {pagination.pages || 1}
              </div>
              <Button
                variant="outline"
                className="rounded-r-md border-neutral-800 hover:bg-neutral-900 hover:border-neutral-700"
                size="sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() => changePage(pagination.page + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default NotificationsPage;
