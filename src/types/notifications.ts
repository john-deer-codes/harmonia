//  src/types/notifications.ts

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
  // Account related
  | "account_verified"
  | "account_updated"
  // Team related
  | "team_invitation"
  | "team_joined"
  | "team_role_updated"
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
  account_verified: "verify",
  account_updated: "account",
  team_invitation: "admin",
  team_joined: "creator",
  team_role_updated: "admin",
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
  dispute_filed: "dispute",
  dispute_resolved: "resolution",
};

// Interface for notification data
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
  actorId: string;
  actorName: string;
  actorUsername: string;
  actorProfileUrl: string;
  actorIsVerified?: boolean;
  teamId?: string;
}

// Interface for notification preferences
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
}

// Category filters
export type NotificationCategory =
  | "all"
  | "campaigns"
  | "content"
  | "auctions"
  | "teams";

// Notification filter state
export interface NotificationFilters {
  showUnreadOnly: boolean;
  prioritizeImportant: boolean;
  showEngagementStats: boolean;
  category: NotificationCategory;
}
