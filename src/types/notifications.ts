//  src/types/notifications.ts

// Platform providers
export type NotificationProvider =
  | "twitter"
  | "linkedin"
  | "tiktok"
  | "instagram"
  | "facebook"
  | "system";

// Notification types
export type NotificationType =
  // Content related
  | "content_created"
  | "content_submitted"
  | "content_approved"
  | "content_rejected"
  | "content_published"
  | "metrics_updated"
  | "content_canceled"
  | "revision_requested"
  | "revision_completed"
  | "draft_comment"
  | "comment_reply"
  // Social engagement
  | "mention"
  | "like"
  | "comment"
  | "share"
  | "follow"
  | "repost"
  // Account related
  | "account_verified"
  | "account_updated"
  | "account_connected"
  | "account_disconnected"
  // Team related
  | "team_invitation"
  | "team_joined"
  | "team_role_updated"
  | "team_member_added"
  | "team_member_removed"
  // Campaign related
  | "campaign_created"
  | "campaign_updated"
  | "campaign_verified"
  | "creator_joined"
  | "payment_processed"
  | "bonus_paid"
  | "funds_reclaimed"
  // Auction related
  | "slot_created"
  | "auction_created"
  | "auction_activated"
  | "bid_placed"
  | "outbid"
  | "auction_ended"
  | "auction_won"
  | "auction_canceled"
  | "content_delivered"
  | "delivery_confirmed"
  // System related
  | "system_maintenance"
  | "feature_announcement"
  | "security_alert"
  // Dispute related
  | "dispute_filed"
  | "dispute_resolved";

// Icon types for display purposes
export type NotificationIconType =
  | "content"
  | "submit"
  | "approve"
  | "reject"
  | "publish"
  | "metrics"
  | "cancel"
  | "mention"
  | "like"
  | "comment"
  | "share"
  | "follow"
  | "repost"
  | "account"
  | "verify"
  | "admin"
  | "creator"
  | "campaign"
  | "update"
  | "payment"
  | "bonus"
  | "funds"
  | "dispute"
  | "resolution"
  | "slot"
  | "auction"
  | "activate"
  | "bid"
  | "outbid"
  | "ended"
  | "won"
  | "deliver"
  | "confirm"
  | "revision"
  | "complete"
  | "system"
  | "security"
  | "default";

// Map notification types to icon types
export const notificationTypeToIconMap: Record<
  NotificationType,
  NotificationIconType
> = {
  content_created: "content",
  content_submitted: "submit",
  content_approved: "approve",
  content_rejected: "reject",
  content_published: "publish",
  metrics_updated: "metrics",
  content_canceled: "cancel",
  revision_requested: "revision",
  revision_completed: "complete",
  draft_comment: "content",
  comment_reply: "content",
  mention: "mention",
  like: "like",
  comment: "comment",
  share: "share",
  follow: "follow",
  repost: "repost",
  account_verified: "verify",
  account_updated: "account",
  account_connected: "account",
  account_disconnected: "account",
  team_invitation: "admin",
  team_joined: "creator",
  team_role_updated: "admin",
  team_member_added: "creator",
  team_member_removed: "admin",
  campaign_created: "campaign",
  campaign_updated: "update",
  campaign_verified: "verify",
  creator_joined: "creator",
  payment_processed: "payment",
  bonus_paid: "bonus",
  funds_reclaimed: "funds",
  slot_created: "slot",
  auction_created: "auction",
  auction_activated: "activate",
  bid_placed: "bid",
  outbid: "outbid",
  auction_ended: "ended",
  auction_won: "won",
  auction_canceled: "cancel",
  content_delivered: "deliver",
  delivery_confirmed: "confirm",
  system_maintenance: "system",
  feature_announcement: "system",
  security_alert: "security",
  dispute_filed: "dispute",
  dispute_resolved: "resolution",
};

// Updated notification actor interface
export interface NotificationActor {
  socialAccountId: string;
  name: string;
  username: string;
  provider: NotificationProvider;
  profileImageUrl?: string;
  isVerified?: boolean;
}

// Updated main notification interface
export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  content: string;
  sourceId?: string;
  sourceType?: string;
  metadata?: Record<string, any>;
  isRead: boolean;
  isPinned: boolean;
  isImportant: boolean;
  createdAt: string;
  expiresAt?: string;
  // Updated actor fields
  actor?: NotificationActor;
  // Legacy fields for backward compatibility
  actorName?: string;
  actorUsername?: string;
  actorProfileUrl?: string;
  actorProfileImageUrl?: string; // alias for compatibility
  actorIsVerified?: boolean;
  actorProvider?: NotificationProvider;
  actorSocialAccountId?: string;
  // Context fields
  teamId?: string;
  campaignId?: string;
  auctionId?: string;
  draftId?: string;
  slotId?: string;
  // Engagement stats (optional)
  engagementStats?: {
    likes: number;
    comments: number;
    shares: number;
    views: number;
  };
  // Provider (optional, for UI convenience)
  provider?: NotificationProvider;
}

// Enhanced notification preferences with provider-specific settings
export interface NotificationPreferences {
  userId: string;
  emailNotifications: boolean;
  inAppNotifications: boolean;
  contentNotifications: boolean;
  campaignNotifications: boolean;
  auctionNotifications: boolean;
  teamNotifications: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  // Provider-specific preferences
  providers: {
    [K in NotificationProvider]?: {
      enabled: boolean;
      important: boolean;
    };
  };
  // Category-specific preferences
  categories: {
    mentions: boolean;
    likes: boolean;
    comments: boolean;
    follows: boolean;
    shares: boolean;
    campaigns: boolean;
    auctions: boolean;
    team: boolean;
    system: boolean;
  };
}

// Enhanced category filters including providers
export type NotificationCategory =
  | "all"
  | "campaigns"
  | "content"
  | "auctions"
  | "teams"
  | "social"
  | "mentions"
  | "system";

// Enhanced notification filter state
export interface NotificationFilters {
  showUnreadOnly: boolean;
  prioritizeImportant: boolean;
  showEngagementStats: boolean;
  category: NotificationCategory;
  provider?: NotificationProvider;
  socialAccountId?: string;
  teamId?: string;
  campaignId?: string;
  startDate?: Date;
  endDate?: Date;
}

// Provider display configuration
export const providerConfig: Record<
  NotificationProvider,
  {
    name: string;
    color: string;
    icon: string;
    bgColor: string;
  }
> = {
  twitter: {
    name: "Twitter",
    color: "#1DA1F2",
    icon: "𝕏",
    bgColor: "bg-blue-500",
  },
  linkedin: {
    name: "LinkedIn",
    color: "#0077B5",
    icon: "in",
    bgColor: "bg-blue-600",
  },
  tiktok: {
    name: "TikTok",
    color: "#FE2C55",
    icon: "♪",
    bgColor: "bg-pink-500",
  },
  instagram: {
    name: "Instagram",
    color: "#E4405F",
    icon: "📷",
    bgColor: "bg-pink-600",
  },
  facebook: {
    name: "Facebook",
    color: "#1877F2",
    icon: "f",
    bgColor: "bg-blue-700",
  },
  system: {
    name: "System",
    color: "#6B7280",
    icon: "⚙️",
    bgColor: "bg-gray-500",
  },
};

// Notification statistics interface
export interface NotificationStats {
  total: number;
  unread: number;
  byProvider: Record<NotificationProvider, number>;
  byCategory: Record<NotificationCategory, number>;
  important: number;
  pinned: number;
  recentActivity: {
    today: number;
    thisWeek: number;
    thisMonth: number;
  };
}
