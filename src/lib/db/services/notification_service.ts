import { PrismaClient } from "@prisma/client";
import { nanoid } from "nanoid";
import { PaginatedResponse } from "./common";

// Core notification interfaces
export interface NotificationActor {
  socialAccountId: string;
  name: string;
  username: string;
  provider: string;
  profileImageUrl?: string;
  isVerified?: boolean;
}

export interface CreateNotificationData {
  userId: string;
  type: string;
  title: string;
  content: string;
  sourceId?: string;
  sourceType?: string;
  isImportant?: boolean;
  metadata?: Record<string, any>;
  actor?: NotificationActor;
  teamId?: string;
  campaignId?: string;
  auctionId?: string;
  draftId?: string;
  slotId?: string;
  expiresInDays?: number;
}

export interface NotificationWithActor {
  id: string;
  userId: string;
  type: string;
  title: string;
  content: string;
  sourceId?: string;
  sourceType?: string;
  metadata?: Record<string, any>;
  isRead: boolean;
  isPinned: boolean;
  isImportant: boolean;
  createdAt: Date;
  expiresAt?: Date;

  // Actor information (who triggered this notification)
  actor?: {
    socialAccountId: string;
    name: string;
    username: string;
    provider: string;
    profileImageUrl?: string;
    isVerified: boolean;
  };

  // Context relationships
  teamId?: string;
  campaignId?: string;
  auctionId?: string;
  draftId?: string;
  slotId?: string;
}

export interface NotificationFilters {
  unreadOnly?: boolean;
  category?: string;
  provider?: string; // Filter by platform (twitter, linkedin, etc.)
  socialAccountId?: string; // Filter by specific social account
  teamId?: string;
  campaignId?: string;
  isImportant?: boolean;
  startDate?: Date;
  endDate?: Date;
}

export interface NotificationStats {
  total: number;
  unread: number;
  important: number;
  pinned: number;
  byProvider: Record<string, number>;
  byCategory: Record<string, number>;
}

export class PrismaNotificationService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Create a new notification
   */
  async createNotification(data: CreateNotificationData): Promise<string> {
    const id = nanoid();

    // Calculate expiration date
    const expiresAt = data.expiresInDays
      ? new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    await this.prisma.notifications.create({
      data: {
        id,
        userId: data.userId,
        type: data.type,
        title: data.title,
        content: data.content,
        sourceId: data.sourceId,
        sourceType: data.sourceType,
        metadata: data.metadata ? JSON.stringify(data.metadata) : undefined,
        isImportant: data.isImportant || false,
        actorSocialAccountId: data.actor?.socialAccountId,
        teamId: data.teamId,
        campaignId: data.campaignId,
        auctionId: data.auctionId,
        draftId: data.draftId,
        slotId: data.slotId,
        expiresAt,
      },
    });

    return id;
  }

  /**
   * Get paginated notifications for a user
   */
  async getUserNotifications(
    userId: string,
    page = 1,
    limit = 20,
    filters: NotificationFilters = {}
  ): Promise<PaginatedResponse<NotificationWithActor>> {
    const skip = (page - 1) * limit;
    const where = this.buildWhereClause(userId, filters);

    // Get total count and notifications in parallel
    const [total, notifications] = await Promise.all([
      this.prisma.notifications.count({ where }),
      this.prisma.notifications.findMany({
        where,
        include: {
          actorSocialAccount: {
            select: {
              id: true,
              provider: true,
              username: true,
              displayName: true,
              profileImageUrl: true,
              metadata: true,
            },
          },
        },
        orderBy: [
          { isPinned: "desc" },
          { isImportant: "desc" },
          { createdAt: "desc" },
        ],
        skip,
        take: limit,
      }),
    ]);

    // Transform notifications
    const transformedNotifications = notifications.map(
      this.transformNotification
    );

    // Build pagination response
    const totalPages = Math.ceil(total / limit);

    return {
      data: transformedNotifications,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  /**
   * Get notification statistics
   */
  async getNotificationStats(
    userId: string,
    filters: NotificationFilters = {}
  ): Promise<NotificationStats> {
    const baseWhere = this.buildWhereClause(userId, filters);

    // Get basic counts
    const [total, unread, important, pinned] = await Promise.all([
      this.prisma.notifications.count({ where: baseWhere }),
      this.prisma.notifications.count({
        where: { ...baseWhere, isRead: false },
      }),
      this.prisma.notifications.count({
        where: { ...baseWhere, isImportant: true },
      }),
      this.prisma.notifications.count({
        where: { ...baseWhere, isPinned: true },
      }),
    ]);

    // Get provider statistics
    const providerStats = await this.getProviderStats(userId, filters);

    // Get category statistics
    const categoryStats = await this.getCategoryStats(userId, filters);

    return {
      total,
      unread,
      important,
      pinned,
      byProvider: providerStats,
      byCategory: categoryStats,
    };
  }

  /**
   * Get notification count (unread by default)
   */
  async getNotificationCount(
    userId: string,
    filters: NotificationFilters = { unreadOnly: true }
  ): Promise<number> {
    const where = this.buildWhereClause(userId, filters);
    return this.prisma.notifications.count({ where });
  }

  /**
   * Mark notification(s) as read
   */
  async markAsRead(
    notificationIds: string | string[],
    userId: string
  ): Promise<void> {
    const ids = Array.isArray(notificationIds)
      ? notificationIds
      : [notificationIds];

    await this.prisma.notifications.updateMany({
      where: {
        id: { in: ids },
        userId, // Security: ensure user owns these notifications
      },
      data: { isRead: true },
    });
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllAsRead(
    userId: string,
    filters: NotificationFilters = {}
  ): Promise<number> {
    const where = this.buildWhereClause(userId, {
      ...filters,
      unreadOnly: true,
    });

    const result = await this.prisma.notifications.updateMany({
      where,
      data: { isRead: true },
    });

    return result.count;
  }

  /**
   * Toggle notification pin status
   */
  async togglePin(notificationId: string, userId: string): Promise<boolean> {
    const notification = await this.prisma.notifications.findFirst({
      where: { id: notificationId, userId },
      select: { isPinned: true },
    });

    if (!notification) {
      throw new Error("Notification not found or access denied");
    }

    const newPinStatus = !notification.isPinned;

    await this.prisma.notifications.update({
      where: { id: notificationId },
      data: { isPinned: newPinStatus },
    });

    return newPinStatus;
  }

  /**
   * Toggle notification importance
   */
  async toggleImportance(
    notificationId: string,
    userId: string
  ): Promise<boolean> {
    const notification = await this.prisma.notifications.findFirst({
      where: { id: notificationId, userId },
      select: { isImportant: true },
    });

    if (!notification) {
      throw new Error("Notification not found or access denied");
    }

    const newImportanceStatus = !notification.isImportant;

    await this.prisma.notifications.update({
      where: { id: notificationId },
      data: { isImportant: newImportanceStatus },
    });

    return newImportanceStatus;
  }

  /**
   * Delete notification(s)
   */
  async deleteNotifications(
    notificationIds: string | string[],
    userId: string
  ): Promise<number> {
    const ids = Array.isArray(notificationIds)
      ? notificationIds
      : [notificationIds];

    const result = await this.prisma.notifications.deleteMany({
      where: {
        id: { in: ids },
        userId, // Security: ensure user owns these notifications
      },
    });

    return result.count;
  }

  /**
   * Clean up expired notifications
   */
  async cleanupExpiredNotifications(): Promise<number> {
    const result = await this.prisma.notifications.deleteMany({
      where: {
        expiresAt: { lte: new Date() },
      },
    });

    return result.count;
  }

  /**
   * Get notifications filtered by social account (useful for platform-specific views)
   */
  async getNotificationsBySocialAccount(
    userId: string,
    socialAccountId: string,
    page = 1,
    limit = 20
  ): Promise<PaginatedResponse<NotificationWithActor>> {
    return this.getUserNotifications(userId, page, limit, { socialAccountId });
  }

  /**
   * Get notifications filtered by provider (e.g., all Twitter notifications)
   */
  async getNotificationsByProvider(
    userId: string,
    provider: string,
    page = 1,
    limit = 20
  ): Promise<PaginatedResponse<NotificationWithActor>> {
    return this.getUserNotifications(userId, page, limit, { provider });
  }

  // Private helper methods

  private buildWhereClause(userId: string, filters: NotificationFilters) {
    const where: any = { userId };

    if (filters.unreadOnly) {
      where.isRead = false;
    }

    if (filters.isImportant !== undefined) {
      where.isImportant = filters.isImportant;
    }

    if (filters.socialAccountId) {
      where.actorSocialAccountId = filters.socialAccountId;
    }

    if (filters.teamId) {
      where.teamId = filters.teamId;
    }

    if (filters.campaignId) {
      where.campaignId = filters.campaignId;
    }

    if (filters.provider) {
      where.actorSocialAccount = {
        provider: filters.provider,
      };
    }

    if (filters.category && filters.category !== "all") {
      where.type = { in: this.getCategoryTypes(filters.category) };
    }

    if (filters.startDate || filters.endDate) {
      where.createdAt = {};
      if (filters.startDate) {
        where.createdAt.gte = filters.startDate;
      }
      if (filters.endDate) {
        where.createdAt.lte = filters.endDate;
      }
    }

    return where;
  }

  private transformNotification = (
    notification: any
  ): NotificationWithActor => {
    const metadata = notification.metadata
      ? JSON.parse(notification.metadata)
      : undefined;

    const actorMetadata = notification.actorSocialAccount?.metadata
      ? JSON.parse(notification.actorSocialAccount.metadata)
      : {};

    return {
      id: notification.id,
      userId: notification.userId,
      type: notification.type,
      title: notification.title,
      content: notification.content,
      sourceId: notification.sourceId || undefined,
      sourceType: notification.sourceType || undefined,
      metadata,
      isRead: notification.isRead,
      isPinned: notification.isPinned,
      isImportant: notification.isImportant,
      createdAt: notification.createdAt,
      expiresAt: notification.expiresAt || undefined,
      actor: notification.actorSocialAccount
        ? {
            socialAccountId: notification.actorSocialAccount.id,
            name: notification.actorSocialAccount.displayName || "",
            username: notification.actorSocialAccount.username || "",
            provider: notification.actorSocialAccount.provider,
            profileImageUrl:
              notification.actorSocialAccount.profileImageUrl || undefined,
            isVerified: actorMetadata.verified || false,
          }
        : undefined,
      teamId: notification.teamId || undefined,
      campaignId: notification.campaignId || undefined,
      auctionId: notification.auctionId || undefined,
      draftId: notification.draftId || undefined,
      slotId: notification.slotId || undefined,
    };
  };

  private async getProviderStats(
    userId: string,
    filters: NotificationFilters
  ): Promise<Record<string, number>> {
    const baseWhere = this.buildWhereClause(userId, filters);

    const providerCounts = await this.prisma.notifications.groupBy({
      by: ["actorSocialAccountId"],
      where: {
        ...baseWhere,
        actorSocialAccountId: { not: null },
      },
      _count: { id: true },
    });

    if (providerCounts.length === 0) return {};

    const socialAccountIds = providerCounts
      .map((pc) => pc.actorSocialAccountId)
      .filter((id): id is string => Boolean(id));

    const socialAccounts = await this.prisma.social_accounts.findMany({
      where: { id: { in: socialAccountIds } },
      select: { id: true, provider: true },
    });

    const providerMap = new Map(
      socialAccounts.map((sa) => [sa.id, sa.provider])
    );

    const stats: Record<string, number> = {};

    for (const count of providerCounts) {
      if (count.actorSocialAccountId) {
        const provider = providerMap.get(count.actorSocialAccountId);
        if (provider) {
          stats[provider] = (stats[provider] || 0) + count._count.id;
        }
      }
    }

    return stats;
  }

  private async getCategoryStats(
    userId: string,
    filters: NotificationFilters
  ): Promise<Record<string, number>> {
    const categories = ["campaigns", "content", "auctions", "teams"];
    const stats: Record<string, number> = {};

    await Promise.all(
      categories.map(async (category) => {
        const where = this.buildWhereClause(userId, { ...filters, category });
        stats[category] = await this.prisma.notifications.count({ where });
      })
    );

    return stats;
  }

  private getCategoryTypes(category: string): string[] {
    const categoryMap: Record<string, string[]> = {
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
        "draft_comment",
        "comment_reply",
        "revision_requested",
        "revision_completed",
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
      ],
      teams: ["team_invitation", "team_joined", "team_role_updated"],
    };

    return categoryMap[category] || [];
  }
}

// Factory function for service instantiation
export function createNotificationService(
  prismaClient?: PrismaClient
): PrismaNotificationService {
  const client = prismaClient || new PrismaClient();
  return new PrismaNotificationService(client);
}
