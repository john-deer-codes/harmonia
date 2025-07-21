// components/NotificationItem.tsx
"use client";

import React from "react";
import { formatDistanceToNow } from "date-fns";
import { motion } from "framer-motion";
import {
  Pin,
  Star,
  MoreHorizontal,
  User,
  Heart,
  MessageSquare,
  Repeat2,
  Share,
  UserPlus,
  Eye,
  CheckCircle2,
  Circle,
  Trash2,
  Flag,
  Target,
  Users,
  Calendar,
  Crown,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Notification,
  NotificationType,
  NotificationProvider,
  providerConfig,
} from "@/types/notifications";
import DOMPurify from "dompurify";

interface NotificationItemProps {
  notification: Notification;
  onToggleRead: (ids: string[]) => void;
  onTogglePin: (ids: string[]) => void;
  onToggleImportant: (ids: string[]) => void;
  onDelete: (ids: string[]) => void;
  showEngagementStats?: boolean;
}

// Type icons mapping
const typeIcons = {
  mention: MessageSquare,
  like: Heart,
  comment: MessageSquare,
  share: Repeat2,
  follow: UserPlus,
  repost: Repeat2,
  view: Eye,
  click: Eye,
  campaign_approved: CheckCircle2,
  campaign_rejected: Circle,
  campaign_completed: Target,
  content_approved: CheckCircle2,
  content_rejected: Circle,
  content_scheduled: Calendar,
  auction_won: Crown,
  auction_outbid: Flag,
  team_invited: Users,
  team_joined: Users,
  team_role_changed: Users,
  system_update: Circle,
  system_maintenance: Circle,
};

// Type colors
const typeColors = {
  mention: "text-blue-400",
  like: "text-red-400",
  comment: "text-blue-400",
  share: "text-green-400",
  follow: "text-purple-400",
  repost: "text-green-400",
  view: "text-neutral-400",
  click: "text-neutral-400",
  campaign_approved: "text-green-400",
  campaign_rejected: "text-red-400",
  campaign_completed: "text-blue-400",
  content_approved: "text-green-400",
  content_rejected: "text-red-400",
  content_scheduled: "text-blue-400",
  auction_won: "text-yellow-400",
  auction_outbid: "text-orange-400",
  team_invited: "text-purple-400",
  team_joined: "text-green-400",
  team_role_changed: "text-blue-400",
  system_update: "text-cyan-400",
  system_maintenance: "text-orange-400",
};

export const NotificationItem = ({
  notification,
  onToggleRead,
  onTogglePin,
  onToggleImportant,
  onDelete,
  showEngagementStats = false,
}: NotificationItemProps) => {
  const handleToggleRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleRead([notification.id]);
  };

  const handleTogglePin = (e: React.MouseEvent) => {
    e.stopPropagation();
    onTogglePin([notification.id]);
  };

  const handleToggleImportant = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleImportant([notification.id]);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Delete this notification?")) {
      onDelete([notification.id]);
    }
  };

  // Get provider config
  // Fallback to 'system' if provider is undefined
  const provider = (notification.provider ?? "system") as NotificationProvider;
  const providerInfo = providerConfig[provider];

  // Get type icon and color
  const TypeIcon =
    notification.type in typeIcons
      ? typeIcons[notification.type as keyof typeof typeIcons]
      : Circle;
  const typeColor =
    notification.type in typeColors
      ? typeColors[notification.type as keyof typeof typeColors]
      : "text-neutral-400";

  // Actor information - handle both old and new schema
  const actorName = notification.actor?.name || notification.actorName;
  const actorUsername =
    notification.actor?.username || notification.actorUsername;
  // Prefer actor.profileImageUrl, fallback to actorProfileImageUrl, then actorProfileUrl
  const actorProfileImage =
    notification.actor?.profileImageUrl ??
    notification.actorProfileImageUrl ??
    notification.actorProfileUrl;

  // Context information
  const contextInfo = [];
  if (notification.metadata?.teamName) {
    contextInfo.push({
      icon: Users,
      label: notification.metadata.teamName,
      color: "text-purple-400",
    });
  }
  if (notification.metadata?.campaignName) {
    contextInfo.push({
      icon: Target,
      label: notification.metadata.campaignName,
      color: "text-blue-400",
    });
  }
  if (notification.metadata?.auctionName) {
    contextInfo.push({
      icon: Crown,
      label: notification.metadata.auctionName,
      color: "text-yellow-400",
    });
  }

  return (
    <motion.div
      layout
      className={cn(
        "group relative p-4 transition-all hover:bg-neutral-900/50",
        !notification.isRead && "bg-blue-950/10 border-l-2 border-l-blue-500"
      )}
    >
      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div className="flex-shrink-0 relative">
          {actorProfileImage ? (
            <img
              src={actorProfileImage}
              alt={actorName || "User"}
              className="w-10 h-10 rounded-full ring-2 ring-neutral-800"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neutral-700 to-neutral-800 flex items-center justify-center ring-2 ring-neutral-800">
              <User className="h-5 w-5 text-neutral-400" />
            </div>
          )}

          {/* Provider badge */}
          {providerInfo && (
            <div
              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-lg"
              style={{ backgroundColor: providerInfo.color }}
            >
              {providerInfo.icon}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {/* Title */}
            <h3 className="font-medium text-white text-sm truncate">
              {notification.title}
            </h3>

            {/* Badges */}
            <div className="flex items-center gap-1 ml-auto">
              {notification.isPinned && (
                <Pin className="h-3 w-3 text-blue-400" />
              )}
              {notification.isImportant && (
                <Star className="h-3 w-3 text-orange-400 fill-current" />
              )}
              {!notification.isRead && (
                <div className="w-2 h-2 bg-blue-500 rounded-full" />
              )}
            </div>
          </div>

          {/* Actor info */}
          {(actorName || actorUsername) && (
            <div className="flex items-center gap-1 text-xs text-neutral-400 mb-2">
              {actorName && <span className="font-medium">{actorName}</span>}
              {actorUsername && <span>@{actorUsername}</span>}
            </div>
          )}

          {/* Content */}
          {notification.content ? (
            <div
              className="text-sm text-neutral-300 mb-2 line-clamp-2 notification-content-html"
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(notification.content),
              }}
            />
          ) : (
            <p className="text-sm text-neutral-300 mb-2 line-clamp-2">
              {notification.content}
            </p>
          )}

          {/* Context tags */}
          {contextInfo.length > 0 && (
            <div className="flex items-center gap-2 mb-2">
              {contextInfo.map((context, index) => (
                <div key={index} className="flex items-center gap-1 text-xs">
                  <context.icon className={cn("h-3 w-3", context.color)} />
                  <span className="text-neutral-500">{context.label}</span>
                </div>
              ))}
            </div>
          )}

          {/* Engagement stats */}
          {showEngagementStats && notification.engagementStats && (
            <div className="flex items-center gap-4 text-xs text-neutral-500 mb-2">
              {notification.engagementStats.likes > 0 && (
                <div className="flex items-center gap-1">
                  <Heart className="h-3 w-3" />
                  <span>{notification.engagementStats.likes}</span>
                </div>
              )}
              {notification.engagementStats.comments > 0 && (
                <div className="flex items-center gap-1">
                  <MessageSquare className="h-3 w-3" />
                  <span>{notification.engagementStats.comments}</span>
                </div>
              )}
              {notification.engagementStats.shares > 0 && (
                <div className="flex items-center gap-1">
                  <Share className="h-3 w-3" />
                  <span>{notification.engagementStats.shares}</span>
                </div>
              )}
              {notification.engagementStats.views > 0 && (
                <div className="flex items-center gap-1">
                  <Eye className="h-3 w-3" />
                  <span>{notification.engagementStats.views}</span>
                </div>
              )}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>
              {formatDistanceToNow(new Date(notification.createdAt), {
                addSuffix: true,
              })}
            </span>

            {providerInfo && (
              <span className="text-neutral-600">{providerInfo.name}</span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 text-neutral-400 hover:text-white hover:bg-neutral-800"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-48 bg-black border-neutral-800"
            >
              <DropdownMenuItem
                onClick={handleToggleRead}
                className="text-neutral-300 hover:bg-neutral-900"
              >
                {notification.isRead ? (
                  <>
                    <Circle className="mr-2 h-4 w-4" />
                    Mark as unread
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Mark as read
                  </>
                )}
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={handleTogglePin}
                className="text-neutral-300 hover:bg-neutral-900"
              >
                <Pin
                  className={cn(
                    "mr-2 h-4 w-4",
                    notification.isPinned && "text-blue-400"
                  )}
                />
                {notification.isPinned ? "Unpin" : "Pin"}
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={handleToggleImportant}
                className="text-neutral-300 hover:bg-neutral-900"
              >
                <Star
                  className={cn(
                    "mr-2 h-4 w-4",
                    notification.isImportant && "text-orange-400"
                  )}
                />
                {notification.isImportant
                  ? "Remove from important"
                  : "Mark as important"}
              </DropdownMenuItem>

              <DropdownMenuSeparator className="bg-neutral-800" />

              <DropdownMenuItem
                onClick={handleDelete}
                className="text-red-400 hover:bg-red-900/20 hover:text-red-300"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </motion.div>
  );
};
