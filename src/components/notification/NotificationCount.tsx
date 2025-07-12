// components/NotificationCount.tsx
// This component shows an indicator with the number of unread notifications

import React, { useEffect, useRef, useState } from "react";
import { Bell, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useNotifications } from "@/hooks/useNotifications";

const NotificationBell = ({ darkMode }: { darkMode?: boolean }) => {
  const router = useRouter();
  const { count, connected, pollingLoading } = useNotifications();

  // Delay disconnect popup logic
  const [disconnectStart, setDisconnectStart] = useState<number | null>(null);
  const [showDisconnect, setShowDisconnect] = useState(false);
  const disconnectTimer = useRef<NodeJS.Timeout | null>(null);
  const DISCONNECT_DELAY = 60 * 1000; // 60 seconds (reduced from 150s)

  useEffect(() => {
    if (!connected && !pollingLoading) {
      if (disconnectStart === null) {
        setDisconnectStart(Date.now());
        setShowDisconnect(false);
        disconnectTimer.current = setTimeout(() => {
          setShowDisconnect(true);
        }, DISCONNECT_DELAY);
      }
    } else {
      setDisconnectStart(null);
      setShowDisconnect(false);
      if (disconnectTimer.current) {
        clearTimeout(disconnectTimer.current);
        disconnectTimer.current = null;
      }
    }
    // Clean up timer on unmount
    return () => {
      if (disconnectTimer.current) {
        clearTimeout(disconnectTimer.current);
        disconnectTimer.current = null;
      }
    };
  }, [connected, pollingLoading, disconnectStart]);

  const handleClick = () => {
    router.push("/notifications");
  };

  const handleRefresh = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent navigation when clicking refresh
    // Force a page refresh to restart polling
    window.location.reload();
  };

  return (
    <div className="relative">
      <button
        className={`relative rounded-full p-2 transition-colors ${
          darkMode
            ? "text-neutral-300 hover:bg-neutral-900 hover:text-white"
            : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
        } ${!connected && !pollingLoading ? "opacity-70" : ""}`}
        aria-label={`Notifications${count > 0 ? `, ${count} unread` : ""}`}
        onClick={handleClick}
        title={
          pollingLoading
            ? "Loading notifications..."
            : connected
              ? "Connected to notifications"
              : "Unable to fetch notifications"
        }
      >
        <Bell className="h-5 w-5" />

        {/* Notification count badge */}
        {!pollingLoading && count > 0 && (
          <span
            className={`absolute top-0 right-0 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full ${
              connected ? "animate-pulse" : ""
            }`}
          >
            {count > 99 ? "99+" : count}
          </span>
        )}

        {/* Connection status indicator */}
        <span
          className={`absolute -bottom-1 -right-1 w-2 h-2 rounded-full transition-colors ${
            pollingLoading
              ? "bg-yellow-400 animate-pulse"
              : connected
                ? "bg-green-400"
                : "bg-red-400"
          }`}
          title={
            pollingLoading
              ? "Loading..."
              : connected
                ? "Up to date"
                : "Connection issues"
          }
        />
      </button>

      {/* Connection warning tooltip */}
      {!connected && !pollingLoading && showDisconnect && (
        <div className="absolute top-full right-0 mt-2 w-64 p-3 bg-neutral-800 border border-neutral-700 rounded-lg shadow-lg z-50">
          <div className="flex items-start space-x-2">
            <WifiOff className="h-4 w-4 text-red-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm text-neutral-200 font-medium">
                Connection Issues
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                Unable to fetch notification updates. Click to refresh.
              </p>
              <button
                onClick={handleRefresh}
                className="text-xs text-blue-400 hover:text-blue-300 mt-1 underline"
              >
                Refresh Page
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
