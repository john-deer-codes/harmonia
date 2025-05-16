// components/NotificationItem.tsx
import React from "react";
import {
  CheckCircle,
  X,
  Pin,
  AlertCircle,
  MessageSquare,
  Bell,
} from "lucide-react";
import { cn } from "@/utils/ts-merge";
import {
  Notification,
  notificationTypeToIconMap,
} from "@/lib/types/notifications";
import { NotificationIcon } from "./NotificationIcon";
import { formatDistanceToNow } from "date-fns";

interface NotificationItemProps {
  notification: Notification;
  onToggleRead: (id: string) => void;
  onTogglePin: (id: string) => void;
  onToggleImportant: (id: string) => void;
  onDelete: (id: string) => void;
  showEngagementStats?: boolean;
}

/**
 * Safely renders HTML content with links
 */
const renderHtmlContent = (htmlContent: string) => {
  // Create a div to parse the HTML
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = htmlContent;

  // Add target and rel attributes to all links for security
  const links = tempDiv.querySelectorAll("a");
  links.forEach((link) => {
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener noreferrer");
    link.setAttribute(
      "class",
      "text-blue-400 hover:text-blue-300 hover:underline"
    );

    // Add stopPropagation to prevent triggering parent click
    link.onclick = (e) => e.stopPropagation();
  });

  // Use dangerouslySetInnerHTML to render the content
  return <div dangerouslySetInnerHTML={{ __html: tempDiv.innerHTML }} />;
};

export function NotificationItem({
  notification,
  onToggleRead,
  onTogglePin,
  onToggleImportant,
  onDelete,
  showEngagementStats = true,
}: NotificationItemProps) {
  // Format the time as "5m", "1h", "2d" etc.
  const formatTime = (dateString: string) => {
    try {
      const date = new Date(dateString);
      const distance = formatDistanceToNow(date, { addSuffix: false });

      // Simplify the format
      return distance
        .replace(" minutes", "m")
        .replace(" minute", "m")
        .replace(" hours", "h")
        .replace(" hour", "h")
        .replace(" days", "d")
        .replace(" day", "d")
        .replace("about ", "")
        .replace("less than ", "")
        .replace("almost ", "");
    } catch (error) {
      return "?";
    }
  };

  // Get metadata values or default
  const getMetadataValue = (key: string, defaultValue: any = null) => {
    if (!notification.metadata) return defaultValue;
    return notification.metadata[key] ?? defaultValue;
  };

  // Get engagement count from metadata
  const engagementCount = getMetadataValue("engagement", 0);

  // Get icon type based on notification type
  const iconType = notificationTypeToIconMap[notification.type] || "default";

  // Handle notification click to navigate to sourceId if available
  const handleContentClick = () => {
    if (notification.sourceId && notification.sourceType) {
      // Mark as read
      onToggleRead(notification.id);

      // Navigate to the source
      // You can customize this based on your routing needs
      const basePath =
        notification.sourceType === "content"
          ? "/content"
          : notification.sourceType === "campaign"
            ? "/campaigns"
            : notification.sourceType === "auction"
              ? "/auctions"
              : "/dashboard";

      window.location.href = `${basePath}/${notification.sourceId}`;
    }
  };

  return (
    <li
      className={cn(
        "relative px-4 py-4 hover:bg-neutral-900/50 transition-colors group",
        !notification.isRead && "bg-neutral-900/40",
        notification.isPinned && "border-l-2 border-blue-500",
        notification.sourceId && "cursor-pointer"
      )}
      onClick={notification.sourceId ? handleContentClick : undefined}
    >
      {notification.isImportant && (
        <div className="absolute top-0 right-0 w-0 h-0 border-t-8 border-r-8 border-t-blue-500 border-r-transparent transform -translate-y-0"></div>
      )}

      <div className="flex">
        {/* Left column with avatar and icon */}
        <div className="mr-4 flex flex-col items-center">
          <div className="relative">
            {notification.actorId ? (
              <img
                src={notification.actorProfileUrl || "/default-avatar.png"}
                alt={notification.actorName || "User"}
                className="h-12 w-12 rounded-full object-cover border border-neutral-800"
              />
            ) : (
              <div className="h-12 w-12 rounded-full bg-neutral-800 flex items-center justify-center">
                <Bell className="h-6 w-6 text-neutral-400" />
              </div>
            )}
            <div className="absolute -bottom-1 -right-1 rounded-full bg-black p-1 border border-neutral-800">
              <NotificationIcon type={iconType} />
            </div>
          </div>
        </div>

        {/* Right column with notification content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center">
              {notification.actorName && (
                <>
                  <span className="font-bold text-white">
                    {notification.actorName}
                  </span>
                  {notification.actorIsVerified && (
                    <div className="ml-1 rounded-full bg-blue-500 p-0.5">
                      <CheckCircle className="h-3 w-3 text-white" />
                    </div>
                  )}
                  {notification.actorUsername && (
                    <span className="ml-1 text-sm text-neutral-500">
                      @{notification.actorUsername}
                    </span>
                  )}
                </>
              )}
            </div>
            <div className="flex items-center text-neutral-500">
              <span className="text-xs">
                {formatTime(notification.createdAt)}
              </span>
              {!notification.isRead && (
                <div className="ml-2 h-2 w-2 rounded-full bg-blue-500"></div>
              )}
            </div>
          </div>
          <p className="text-sm text-neutral-300">{notification.title}</p>

          {notification.content && (
            <div
              className="mt-2 rounded-lg border border-neutral-800 bg-neutral-900/80 backdrop-blur-sm p-3 text-sm text-neutral-400"
              onClick={(e) => e.stopPropagation()} // Prevent content clicks from triggering parent click
            >
              {renderHtmlContent(notification.content)}
            </div>
          )}

          {/* Engagement stats */}
          {showEngagementStats && engagementCount > 0 && (
            <div className="mt-2 text-xs text-neutral-500 flex items-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3 w-3 mr-1"
              >
                <line x1="18" y1="20" x2="18" y2="10"></line>
                <line x1="12" y1="20" x2="12" y2="4"></line>
                <line x1="6" y1="20" x2="6" y2="14"></line>
              </svg>
              {engagementCount} engagement
              {engagementCount !== 1 ? "s" : ""}
            </div>
          )}
        </div>
      </div>

      {/* Action buttons */}
      <div className="mt-3 flex justify-end space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleRead(notification.id);
          }}
          className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-blue-400 transition-colors"
          aria-label={notification.isRead ? "Mark as unread" : "Mark as read"}
        >
          {notification.isRead ? (
            <MessageSquare className="h-4 w-4" />
          ) : (
            <CheckCircle className="h-4 w-4" />
          )}
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(notification.id);
          }}
          className={cn(
            "rounded-full p-1.5 hover:bg-neutral-800 transition-colors",
            notification.isPinned
              ? "text-blue-400"
              : "text-neutral-500 hover:text-blue-400"
          )}
          aria-label={notification.isPinned ? "Unpin" : "Pin"}
        >
          <Pin className="h-4 w-4" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleImportant(notification.id);
          }}
          className={cn(
            "rounded-full p-1.5 hover:bg-neutral-800 transition-colors",
            notification.isImportant
              ? "text-yellow-400"
              : "text-neutral-500 hover:text-yellow-400"
          )}
          aria-label={
            notification.isImportant ? "Remove importance" : "Mark as important"
          }
        >
          <AlertCircle className="h-4 w-4" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(notification.id);
          }}
          className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-red-500 transition-colors"
          aria-label="Delete notification"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}
