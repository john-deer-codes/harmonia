// components/NotificationCount.tsx
// This component shows an indicator with the number of unread notifications

import React, { useEffect, useRef, useState } from "react";
import { Bell, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useNotifications } from "@/hooks/useNotifications";

const NotificationBell = () => {
  const router = useRouter();
  const { count, connected, sseLoading, reconnectSSE } = useNotifications();

  // Delay disconnect popup logic
  const [disconnectStart, setDisconnectStart] = useState<number | null>(null);
  const [showDisconnect, setShowDisconnect] = useState(false);
  const disconnectTimer = useRef<NodeJS.Timeout | null>(null);
  const DISCONNECT_DELAY = 150 * 1000; // 150 seconds

  useEffect(() => {
    if (!connected && !sseLoading) {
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
  }, [connected, sseLoading, disconnectStart]);

  const handleClick = () => {
    router.push("/notifications");
  };

  const handleReconnect = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent navigation when clicking reconnect
    reconnectSSE();
  };

  return (
    <div className="relative">
      <button
        className={`relative rounded-full p-2 text-neutral-300 hover:bg-neutral-900 hover:text-white transition-colors ${
          !connected && !sseLoading ? "opacity-70" : ""
        }`}
        aria-label={`Notifications${count > 0 ? `, ${count} unread` : ""}`}
        onClick={handleClick}
        title={
          sseLoading
            ? "Connecting to notifications..."
            : connected
              ? "Connected to notifications"
              : "Disconnected from notifications"
        }
      >
        <Bell className="h-5 w-5" />

        {/* Notification count badge */}
        {!sseLoading && count > 0 && (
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
            sseLoading
              ? "bg-yellow-400 animate-pulse"
              : connected
                ? "bg-green-400"
                : "bg-red-400"
          }`}
          title={
            sseLoading
              ? "Connecting..."
              : connected
                ? "Connected"
                : "Disconnected"
          }
        />
      </button>

      {/* Disconnection warning tooltip */}
      {!connected && !sseLoading && showDisconnect && (
        <div className="absolute top-full right-0 mt-2 w-64 p-3 bg-neutral-800 border border-neutral-700 rounded-lg shadow-lg z-50">
          <div className="flex items-start space-x-2">
            <WifiOff className="h-4 w-4 text-red-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm text-neutral-200 font-medium">
                Connection Lost
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                Real-time notifications are unavailable. Click to retry.
              </p>
              <button
                onClick={handleReconnect}
                className="text-xs text-blue-400 hover:text-blue-300 mt-1 underline"
              >
                Reconnect
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;

// // 2. components/NotificationCount.tsx
// // This component shows an indicator with the number of unread notifications

// import React, { useState, useEffect } from "react";
// import { Bell } from "lucide-react";
// import { useRouter } from "next/navigation"; // Import for navigation

// const NotificationBell = () => {
//   const [count, setCount] = useState(0);
//   const [loading, setLoading] = useState(true);
//   const router = useRouter();

//   useEffect(() => {
//     // Fetch the notification count when component mounts
//     const fetchNotificationCount = async () => {
//       try {
//         setLoading(true);
//         const response = await fetch(
//           "/api/notifications/count?unreadOnly=true"
//         );
//         if (!response.ok) {
//           throw new Error("Failed to fetch notification count");
//         }
//         const data = await response.json();
//         setCount(data.count);
//       } catch (error) {
//         console.error("Error fetching notifications:", error);
//       } finally {
//         setLoading(false);
//       }
//     };

//     fetchNotificationCount();

//     // Optional: Set up polling to periodically check for new notifications
//     // const intervalId = setInterval(fetchNotificationCount, 60000); // Every minute

//     // return () => clearInterval(intervalId); // Clean up on unmount
//   }, []);

//   const handleClick = () => {
//     router.push("/notifications");
//   };

//   return (
//     <button
//       className="relative rounded-full p-2 text-neutral-300 hover:bg-neutral-900 hover:text-white transition-colors"
//       aria-label={`Notifications${count > 0 ? `, ${count} unread` : ""}`}
//       onClick={handleClick}
//     >
//       <Bell className="h-5 w-5" />

//       {!loading && count > 0 && (
//         <span className="absolute top-0 right-0 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
//           {count > 99 ? "99+" : count}
//         </span>
//       )}
//     </button>
//   );
// };

// export default NotificationBell;
