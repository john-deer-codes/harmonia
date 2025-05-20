// import { Notification } from "@/lib/types/notifications";
import { PrismaClient } from "@prisma/client";
import {
  Notification,
  NotificationPreferences,
  NotificationType,
} from "@/lib/types/notifications";
import { nanoid } from "nanoid";
import { AuctionWithDetails } from "./auction_service";

export class PrismaNotificationService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Create a new notification
  async createNotification(
    notification: Omit<Notification, "id">
  ): Promise<string> {
    const id = nanoid();

    await this.prisma.notifications.create({
      data: {
        id,
        userId: notification.userId,
        type: notification.type,
        title: notification.title,
        content: notification.content,
        sourceId: notification.sourceId,
        sourceType: notification.sourceType,
        metadata: notification.metadata
          ? JSON.stringify(notification.metadata)
          : null,
        isRead: notification.isRead || false,
        isPinned: notification.isPinned || false,
        isImportant: notification.isImportant || false,
        createdAt: notification.createdAt || new Date().toISOString(),
        expiresAt: notification.expiresAt,
        actorId: notification.actorId,
        actorName: notification.actorName,
        actorUsername: notification.actorUsername,
        actorProfileUrl: notification.actorProfileUrl,
        actorIsVerified: notification.actorIsVerified,
        teamId: notification.teamId,
      },
    });

    return id;
  }

  // Get user notifications with pagination and filters
  async getUserNotifications(
    userId: string,
    options: {
      page?: number;
      limit?: number;
      unreadOnly?: boolean;
      category?: string;
    } = {}
  ): Promise<{ notifications: Notification[]; total: number }> {
    const { page = 1, limit = 10, unreadOnly = false, category } = options;
    const skip = (page - 1) * limit;

    // Build where clause based on filters
    const where: any = { userId };

    if (unreadOnly) {
      where.isRead = false;
    }

    // Filter by category
    if (category && category !== "all") {
      const categoryTypes: Record<string, string[]> = {
        campaigns: [
          "campaign_created",
          "campaign_updated",
          "campaign_verified",
          "creator_joined",
          "payment_processed",
          "bonus_paid",
          "funds_reclaimed",
        ],
        content: [
          "content_created",
          "content_submitted",
          "content_approved",
          "content_rejected",
          "content_published",
          "metrics_updated",
          "content_canceled",
        ],
        auctions: [
          "slot_created",
          "auction_created",
          "auction_activated",
          "bid_placed",
          "outbid",
          "auction_ended",
          "auction_won",
          "auction_canceled",
          "content_delivered",
          "delivery_confirmed",
          "revision_requested",
          "revision_completed",
        ],
        teams: ["team_invitation", "team_joined", "team_role_updated"],
      };

      where.type = { in: categoryTypes[category] || [] };
    }

    // Get total count for pagination
    const total = await this.prisma.notifications.count({ where });

    // Get notifications
    const results = await this.prisma.notifications.findMany({
      where,
      orderBy: [
        { isPinned: "desc" },
        { isImportant: "desc" },
        { createdAt: "desc" },
      ],
      skip,
      take: limit,
    });

    // Transform results
    const notifications = results.map((notification) => ({
      id: notification.id,
      userId: notification.userId,
      type: notification.type as NotificationType,
      title: notification.title,
      content: notification.content,
      sourceId: notification.sourceId || undefined,
      sourceType: notification.sourceType || undefined,
      metadata: notification.metadata
        ? JSON.parse(notification.metadata)
        : undefined,
      isRead: notification.isRead,
      isPinned: notification.isPinned,
      isImportant: notification.isImportant,
      createdAt: notification.createdAt,
      expiresAt: notification.expiresAt || undefined,
      actorId: notification.actorId || undefined,
      actorName: notification.actorName || undefined,
      actorUsername: notification.actorUsername || undefined,
      actorProfileUrl: notification.actorProfileUrl || undefined,
      actorIsVerified: notification.actorIsVerified || undefined,
      teamId: notification.teamId || undefined,
    }));

    return { notifications, total };
  }

  // Mark notification as read
  async markAsRead(id: string): Promise<void> {
    await this.prisma.notifications.update({
      where: { id },
      data: { isRead: true },
    });
  }

  // Mark all notifications as read for a user
  async markAllAsRead(userId: string): Promise<void> {
    await this.prisma.notifications.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  // Toggle notification pin status
  async togglePin(id: string): Promise<boolean> {
    const notification = await this.prisma.notifications.findUnique({
      where: { id },
      select: { isPinned: true },
    });

    if (!notification) return false;

    const newPinStatus = !notification.isPinned;

    await this.prisma.notifications.update({
      where: { id },
      data: { isPinned: newPinStatus },
    });

    return newPinStatus;
  }

  // Toggle notification importance
  async toggleImportance(id: string): Promise<boolean> {
    const notification = await this.prisma.notifications.findUnique({
      where: { id },
      select: { isImportant: true },
    });

    if (!notification) return false;

    const newImportanceStatus = !notification.isImportant;

    await this.prisma.notifications.update({
      where: { id },
      data: { isImportant: newImportanceStatus },
    });

    return newImportanceStatus;
  }

  // Delete a notification
  async deleteNotification(id: string): Promise<boolean> {
    try {
      await this.prisma.notifications.delete({
        where: { id },
      });
      return true;
    } catch (error) {
      console.error("Error deleting notification:", error);
      return false;
    }
  }

  // Get notification count
  async getNotificationCount(
    userId: string,
    unreadOnly = false
  ): Promise<number> {
    const where: any = { userId };

    if (unreadOnly) {
      where.isRead = false;
    }

    return this.prisma.notifications.count({ where });
  }

  // Get user notification preferences
  async getNotificationPreferences(
    userId: string
  ): Promise<NotificationPreferences | null> {
    const prefs = await this.prisma.notification_preferences.findUnique({
      where: { userId },
    });

    if (!prefs) return null;

    return {
      userId: prefs.userId,
      emailNotifications: prefs.emailNotifications,
      inAppNotifications: prefs.inAppNotifications,
      contentNotifications: prefs.contentNotifications,
      campaignNotifications: prefs.campaignNotifications,
      auctionNotifications: prefs.auctionNotifications,
      teamNotifications: prefs.teamNotifications,
      quietHoursEnabled: prefs.quietHoursEnabled,
      quietHoursStart: prefs.quietHoursStart || undefined,
      quietHoursEnd: prefs.quietHoursEnd || undefined,
    };
  }

  // Update notification preferences
  async updateNotificationPreferences(
    userId: string,
    preferences: Partial<NotificationPreferences>
  ): Promise<void> {
    // Check if preferences exist
    const existing = await this.prisma.notification_preferences.findUnique({
      where: { userId },
    });

    if (existing) {
      // Update existing preferences
      await this.prisma.notification_preferences.update({
        where: { userId },
        data: preferences,
      });
    } else {
      // Create new preferences
      await this.prisma.notification_preferences.create({
        data: {
          userId,
          ...preferences,
        },
      });
    }
  }

  // Clean up expired notifications
  async cleanupExpiredNotifications(): Promise<number> {
    const now = new Date().toISOString();
    const result = await this.prisma.notifications.deleteMany({
      where: {
        expiresAt: { lte: now },
      },
    });

    return result.count;
  }

  async createNewBidNotification(
    userId: string,
    auctionId: string,
    amount: number,
    auctionTitle: string
  ): Promise<void> {
    await this.createNotification({
      userId: userId,
      type: "bid_placed",
      title: `New Bid Received`,
      content: `New bid of $${amount / 1_000_000} on your auction  <a href='/slots/${auctionId}'>${auctionTitle}</a>`,
      sourceId: auctionId,
      sourceType: "auction",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
    });
  }

  async createOutbidNotification(
    auction: AuctionWithDetails,
    userId: string,
    newBidAmount: number
  ): Promise<void> {
    await this.createNotification({
      userId: userId,
      type: "outbid",
      title: `You've Been Outbid`,
      content: `Someone has placed a higher bid of $${newBidAmount / 1_000_000} on <a href='/slots/${auction.id}'>${auction.title}</a>.`,
      sourceId: auction.id,
      sourceType: "auction",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
    });
  }

  async createAuctionEndedNotification(
    auction: AuctionWithDetails,
    hasWinner: boolean
  ): Promise<void> {
    const notificationType = hasWinner ? "auction_ended" : "auction_canceled";
    const title = hasWinner
      ? `Auction Ended with Winner`
      : `Auction Ended with No Bids`;
    const content = hasWinner
      ? `Your auction  <a href='/slots/${auction.id}'>${auction.title}</a> has ended with a winning bid of $${auction.currentPrice / 1_000_000} by **. Don't worry, you will get notified when they send their first draft for revisions. Please endeavour to ** as soon as possible`
      : `Sadly, your auction  <a href='/slots/${auction.id}'>${auction.title}</a>  has ended with no bids.`;

    await this.createNotification({
      userId: auction.creatorId,
      type: notificationType,
      title,
      content,
      sourceId: auction.id,
      sourceType: "auction",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
    });
  }

  async createAuctionWonNotification(
    auction: AuctionWithDetails,
    winnerId: string,
    draftAccessToken: string
  ): Promise<void> {
    // Construct base URL for shared links
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;

    let content = `Congratulations! You won the auction <a href='/slots/${auction.id}'>${auction.title}</a> with your bid of $${auction.currentPrice / 1_000_000}.`;

    // Add link to draft content if available
    if (draftAccessToken) {
      content += ` You can start collaborating with this <a href='/content/compose/twitter/?content=${draftAccessToken}'> draft content </a>`;
    }

    await this.createNotification({
      userId: winnerId,
      type: "auction_won",
      title: `You Won an Auction!`,
      content,
      sourceId: auction.id,
      sourceType: "auction",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
    });
  }

  async createAuctionCreatedNotification(
    auction: AuctionWithDetails
  ): Promise<void> {
    await this.createNotification({
      userId: auction.creatorId,
      type: "auction_created",
      title: `Auction Created`,
      content: `Your auction <a href='/slots/${auction.id}'>${auction.title}</a> has been successfully created.`,
      sourceId: auction.id,
      sourceType: "auction",
      isRead: false,
      isPinned: false,
      isImportant: false,
      createdAt: new Date().toISOString(),
    });
  }

  async createAuctionActivatedNotification(
    auction: AuctionWithDetails
  ): Promise<void> {
    await this.createNotification({
      userId: auction.creatorId,
      type: "auction_activated",
      title: `Auction Activated`,
      content: `Your auction  <a href='/slots/${auction.id}'>${auction.title}</a> is now live and accepting bids.`,
      sourceId: auction.id,
      sourceType: "auction",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
    });
  }

  async createAuctionCancelledNotification(
    auction: AuctionWithDetails,
    userId: string
  ): Promise<void> {
    await this.createNotification({
      userId: userId,
      type: "auction_canceled",
      title: `Auction Cancelled`,
      content: `The auction <a href='/slots/${auction.id}'>${auction.title}</a> has been cancelled by the creator.`,
      sourceId: auction.id,
      sourceType: "auction",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
    });
  }
}

// Helper function to create the service with a singleton-like approach
export function createNotificationService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaNotificationService(client);
}
