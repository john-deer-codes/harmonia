// 2. components/NotificationCount.tsx
// This component shows an indicator with the number of unread notifications

import React, { useState, useEffect } from "react";
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation"; // Import for navigation

const NotificationBell = () => {
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Fetch the notification count when component mounts
    const fetchNotificationCount = async () => {
      try {
        setLoading(true);
        const response = await fetch(
          "/api/notifications/count?unreadOnly=true"
        );
        if (!response.ok) {
          throw new Error("Failed to fetch notification count");
        }
        const data = await response.json();
        setCount(data.count);
      } catch (error) {
        console.error("Error fetching notifications:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchNotificationCount();

    // Optional: Set up polling to periodically check for new notifications
    const intervalId = setInterval(fetchNotificationCount, 60000); // Every minute

    return () => clearInterval(intervalId); // Clean up on unmount
  }, []);

  const handleClick = () => {
    router.push("/notifications");
  };

  return (
    <button
      className="relative rounded-full p-2 text-neutral-300 hover:bg-neutral-900 hover:text-white transition-colors"
      aria-label={`Notifications${count > 0 ? `, ${count} unread` : ""}`}
      onClick={handleClick}
    >
      <Bell className="h-5 w-5" />

      {!loading && count > 0 && (
        <span className="absolute top-0 right-0 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );
};

export default NotificationBell;
