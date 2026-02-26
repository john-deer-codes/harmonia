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
  ArrowUpDown,
  X,
  BarChart3,
  DollarSign,
  ShieldOff,
  Edit,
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
  notificationTypeToIconMap,
  NotificationIconType,
} from "@/types/notifications";
import DOMPurify from "dompurify";
import { useMemo } from "react";

interface NotificationItemProps {
  notification: Notification;
  onToggleRead: (ids: string[]) => void;
  onTogglePin: (ids: string[]) => void;
  onToggleImportant: (ids: string[]) => void;
  onDelete: (ids: string[]) => void;
  showEngagementStats?: boolean;
}

// Icon mapping for NotificationIconType
const iconComponents: Record<NotificationIconType, React.ComponentType<any>> = {
  content: Eye,
  submit: ArrowUpDown,
  approve: CheckCircle2,
  reject: X,
  publish: Calendar,
  metrics: BarChart3,
  cancel: Trash2,
  mention: MessageSquare,
  like: Heart,
  comment: MessageSquare,
  share: Share,
  follow: UserPlus,
  repost: Repeat2,
  account: User,
  verify: CheckCircle2,
  admin: Users,
  creator: Crown,
  campaign: Target,
  update: Circle,
  payment: DollarSign,
  bonus: Star,
  funds: DollarSign,
  dispute: Flag,
  resolution: CheckCircle2,
  slot: Calendar,
  auction: Crown,
  activate: Circle,
  bid: ArrowUpDown,
  outbid: Flag,
  ended: Circle,
  won: Crown,
  deliver: Share,
  confirm: CheckCircle2,
  revision: Edit,
  complete: CheckCircle2,
  system: Circle,
  security: ShieldOff,
  default: Circle,
};

// Type colors with enhanced blue theme
const typeColors = {
  mention: "text-[#1D9BF0]",
  like: "text-red-400",
  comment: "text-[#1D9BF0]",
  share: "text-emerald-400",
  follow: "text-purple-400",
  repost: "text-emerald-400",
  view: "text-muted-foreground",
  click: "text-muted-foreground",
  campaign_approved: "text-emerald-400",
  campaign_rejected: "text-red-400",
  campaign_completed: "text-[#1D9BF0]",
  content_approved: "text-emerald-400",
  content_rejected: "text-red-400",
  content_scheduled: "text-[#1D9BF0]",
  auction_won: "text-amber-400",
  auction_outbid: "text-orange-400",
  team_invited: "text-purple-400",
  team_joined: "text-emerald-400",
  team_role_changed: "text-[#1D9BF0]",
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
  const provider = (notification.provider ?? "system") as NotificationProvider;
  const providerInfo = providerConfig[provider];

  // Get icon by notification type using notificationTypeToIconMap
  const iconType: NotificationIconType =
    notificationTypeToIconMap[notification.type as NotificationType] ||
    "default";
  const TypeIcon = iconComponents[iconType] || Circle;
  const typeColor =
    notification.type in typeColors
      ? typeColors[notification.type as keyof typeof typeColors]
      : "text-muted-foreground";

  // Actor information
  const actorName = notification.actor?.name || notification.actorName;
  const actorUsername =
    notification.actor?.username || notification.actorUsername;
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
      color: "text-[#1D9BF0]",
    });
  }
  if (notification.metadata?.auctionName) {
    contextInfo.push({
      icon: Crown,
      label: notification.metadata.auctionName,
      color: "text-amber-400",
    });
  }

  // Ensure all links in notification content open in a new tab
  const processedContent = useMemo(() => {
    if (!notification.content) return "";
    // Sanitize first
    let html = DOMPurify.sanitize(notification.content);
    // Replace <a ...> with <a ... target="_blank" rel="noopener noreferrer">
    html = html.replace(/<a\b([^>]*)>/gi, (match, attrs) => {
      // If already has target or rel, replace them
      let newAttrs = attrs
        .replace(/target=(["'])[^"']*\1/gi, "")
        .replace(/rel=(["'])[^"']*\1/gi, "");
      return `<a${newAttrs} target="_blank" rel="noopener noreferrer">`;
    });
    return html;
  }, [notification.content]);

  return (
    <motion.div
      layout
      className={cn(
        "group relative overflow-hidden rounded-xl transition-all duration-300 hover:shadow-lg",
        // Base styling with card gradient and backdrop blur
        "border border-border backdrop-blur-md bg-card/60",
        // Unread notifications get subtle left border
        !notification.isRead && "border-l-2 border-l-[#1D9BF0]",
        // Enhanced hover effects
        "hover:bg-muted/50 hover:border-muted-foreground hover:shadow-xl hover:shadow-background/20"
      )}
    >
      <div className="relative p-4">
        <div className="flex items-start gap-3">
          {/* Avatar with enhanced styling */}
          <div className="flex-shrink-0 relative">
            {actorProfileImage ? (
              <img
                src={actorProfileImage}
                alt={actorName || "User"}
                className="w-11 h-11 rounded-full ring-2 ring-border hover:ring-[#1D9BF0]/50 transition-all duration-200"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-muted to-muted flex items-center justify-center ring-2 ring-border hover:ring-[#1D9BF0]/50 transition-all duration-200">
                <User className="h-5 w-5 text-muted-foreground" />
              </div>
            )}

            {/* Type badge (dynamic by notification type) */}
            <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center shadow-lg border-2 border-background bg-card">
              <TypeIcon className={cn("h-4 w-4", typeColor)} />
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            {/* Actor info with enhanced styling - moved above title */}
            {(actorName || actorUsername) && (
              <div className="flex items-center gap-2 text-xs mb-1">
                {actorName && (
                  <span className="font-extrabold text-foreground text-base">
                    {actorName}
                  </span>
                )}
                {actorUsername && (
                  <span className="text-muted-foreground text-sm">
                    @{actorUsername}
                  </span>
                )}
              </div>
            )}
            <div className="flex items-center gap-2 mb-2">
              {/* Title with enhanced styling */}
              <h3 className="font-semibold text-foreground text-sm truncate">
                {notification.title}
              </h3>

              {/* Enhanced badges */}
              <div className="flex items-center gap-1.5 ml-auto">
                {notification.isPinned && (
                  <div className="p-1 rounded-full bg-[#1D9BF0]/20 border border-[#1D9BF0]/30">
                    <Pin className="h-3 w-3 text-[#1D9BF0]" />
                  </div>
                )}
                {notification.isImportant && (
                  <div className="p-1 rounded-full bg-amber-500/20 border border-amber-500/30">
                    <Star className="h-3 w-3 text-amber-400 fill-current" />
                  </div>
                )}
                {!notification.isRead && (
                  <div className="w-2.5 h-2.5 bg-[#1D9BF0] rounded-full shadow-lg shadow-blue-500/30" />
                )}
              </div>
            </div>

            {/* Content with better typography */}
            {notification.content ? (
              <div className="mb-3">
                <div className="rounded-lg bg-card p-4 border border-border">
                  <div
                    className="text-sm text-muted-foreground notification-content-html leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: processedContent,
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="mb-3">
                <div className="rounded-lg bg-card p-4 border border-border">
                  <p className="text-sm text-muted-foreground notification-content-html leading-relaxed">
                    {notification.content}
                  </p>
                </div>
              </div>
            )}

            {/* Enhanced context tags */}
            {contextInfo.length > 0 && (
              <div className="flex items-center gap-2 mb-3">
                {contextInfo.map((context, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-1.5 text-xs bg-background/40 border border-border px-2.5 py-1 rounded-full backdrop-blur-sm"
                  >
                    <context.icon className={cn("h-3 w-3", context.color)} />
                    <span className="text-muted-foreground font-medium">
                      {context.label}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Enhanced engagement stats */}
            {showEngagementStats && notification.engagementStats && (
              <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3 p-2 bg-background/30 border border-border rounded-lg backdrop-blur-sm">
                {notification.engagementStats.likes > 0 && (
                  <div className="flex items-center gap-1.5 text-red-400">
                    <Heart className="h-3 w-3" />
                    <span className="font-medium">
                      {notification.engagementStats.likes}
                    </span>
                  </div>
                )}
                {notification.engagementStats.comments > 0 && (
                  <div className="flex items-center gap-1.5 text-[#1D9BF0]">
                    <MessageSquare className="h-3 w-3" />
                    <span className="font-medium">
                      {notification.engagementStats.comments}
                    </span>
                  </div>
                )}
                {notification.engagementStats.shares > 0 && (
                  <div className="flex items-center gap-1.5 text-emerald-400">
                    <Share className="h-3 w-3" />
                    <span className="font-medium">
                      {notification.engagementStats.shares}
                    </span>
                  </div>
                )}
                {notification.engagementStats.views > 0 && (
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Eye className="h-3 w-3" />
                    <span className="font-medium">
                      {notification.engagementStats.views}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Enhanced footer */}
            <div className="flex items-center justify-between text-xs">
              <span className="text-neutral-500 font-medium">
                {formatDistanceToNow(new Date(notification.createdAt), {
                  addSuffix: true,
                })}
              </span>

              {providerInfo && (
                <span className="text-muted-foreground font-medium bg-background/30 px-2 py-1 rounded-full border border-border">
                  {providerInfo.name}
                </span>
              )}
            </div>
          </div>

          {/* Enhanced actions menu */}
          <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-all duration-200">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground hover:bg-accent rounded-full transition-all duration-200 hover:scale-105"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-52 bg-card/90 border-border backdrop-blur-md shadow-xl rounded-xl"
              >
                <DropdownMenuItem
                  onClick={handleToggleRead}
                  className="text-muted-foreground hover:bg-accent rounded-lg mx-1 transition-colors"
                >
                  {notification.isRead ? (
                    <>
                      <Circle className="mr-2 h-4 w-4" />
                      Mark as unread
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4 text-[#1D9BF0]" />
                      Mark as read
                    </>
                  )}
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={handleTogglePin}
                  className="text-muted-foreground hover:bg-accent rounded-lg mx-1 transition-colors"
                >
                  <Pin
                    className={cn(
                      "mr-2 h-4 w-4",
                      notification.isPinned && "text-[#1D9BF0]"
                    )}
                  />
                  {notification.isPinned ? "Unpin" : "Pin"}
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={handleToggleImportant}
                  className="text-muted-foreground hover:bg-accent rounded-lg mx-1 transition-colors"
                >
                  <Star
                    className={cn(
                      "mr-2 h-4 w-4",
                      notification.isImportant && "text-amber-400"
                    )}
                  />
                  {notification.isImportant
                    ? "Remove from important"
                    : "Mark as important"}
                </DropdownMenuItem>

                <DropdownMenuSeparator className="bg-muted mx-1" />

                <DropdownMenuItem
                  onClick={handleDelete}
                  className="text-red-400 hover:bg-red-900/20 hover:text-red-300 rounded-lg mx-1 transition-colors"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
