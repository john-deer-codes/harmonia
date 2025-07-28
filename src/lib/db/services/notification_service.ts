import { PrismaClient } from "@prisma/client";
import { nanoid } from "nanoid";
import { PaginatedResponse, PaginationOptions } from "./common";
import {
  NotificationActor,
  NotificationPreferences,
} from "@/types/notifications";

export interface CreateNotificationData {
  userIds: string[]; // Now supports multiple recipients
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
  actor?: NotificationActor;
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
  provider?: string;
  socialAccountId?: string;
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
   * Create a new notification (multi-recipient supported)
   */
  async createNotification(data: CreateNotificationData): Promise<string> {
    const messageId = nanoid();
    const expiresAt = data.expiresInDays
      ? new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    // 1. Create the notification message
    await this.prisma.notification_messages.create({
      data: {
        id: messageId,
        type: data.type,
        title: data.title,
        content: data.content,
        metadata: data.metadata ? data.metadata : undefined,
        createdAt: new Date(),
        expiresAt,
        teamId: data.teamId,
        campaignId: data.campaignId,
        auctionId: data.auctionId,
        draftId: data.draftId,
        slotId: data.slotId,
        actorUserId: undefined, // Optionally set if you want
        actorSocialAccountId: data.actor?.socialAccountId,
      },
    });

    // 2. Create recipient rows
    await this.prisma.notification_recipients.createMany({
      data: data.userIds.map((userId) => ({
        id: nanoid(),
        messageId,
        userId,
        isRead: false,
        isPinned: false,
        isImportant: data.isImportant || false,
        deliveredAt: new Date(),
      })),
    });

    return messageId;
  }

  /**
   * Get paginated notifications for a user
   */
  async getUserNotifications(
    userId: string,
    page = 1,
    limit = 20,
    filters: NotificationFilters = {},
    paginationOptions?: PaginationOptions
  ): Promise<PaginatedResponse<NotificationWithActor>> {
    const skip = (page - 1) * limit;
    const where = this.buildRecipientWhereClause(userId, filters);

    // Build orderBy array
    let orderBy: any[] = [
      { isPinned: "desc" },
      { isImportant: "desc" },
      { deliveredAt: "desc" },
    ];
    if (paginationOptions?.orderBy) {
      orderBy = [
        {
          [paginationOptions.orderBy]:
            paginationOptions.orderDirection || "desc",
        },
      ];
    }

    // Get total count and notifications in parallel
    const [total, recipients] = await Promise.all([
      this.prisma.notification_recipients.count({ where }),
      this.prisma.notification_recipients.findMany({
        where,
        include: {
          message: {
            include: {
              actorSocialAccount: true,
            },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
    ]);

    // Transform notifications
    const transformedNotifications = recipients.map(this.transformNotification);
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
    const baseWhere = this.buildRecipientWhereClause(userId, filters);

    // Get basic counts
    const [total, unread, important, pinned] = await Promise.all([
      this.prisma.notification_recipients.count({ where: baseWhere }),
      this.prisma.notification_recipients.count({
        where: { ...baseWhere, isRead: false },
      }),
      this.prisma.notification_recipients.count({
        where: { ...baseWhere, isImportant: true },
      }),
      this.prisma.notification_recipients.count({
        where: { ...baseWhere, isPinned: true },
      }),
    ]);

    // Get provider statistics (optional, can be implemented as needed)
    // Get category statistics (optional, can be implemented as needed)
    return {
      total,
      unread,
      important,
      pinned,
      byProvider: {},
      byCategory: {},
    };
  }

  /**
   * Get notification count (unread by default)
   */
  async getNotificationCount(
    userId: string,
    filters: NotificationFilters = { unreadOnly: true }
  ): Promise<number> {
    const where = this.buildRecipientWhereClause(userId, filters);
    return this.prisma.notification_recipients.count({ where });
  }

  /**
   * Mark notification(s) as read
   */
  async markAsRead(
    notificationRecipientIds: string | string[],
    userId: string
  ): Promise<void> {
    const ids = Array.isArray(notificationRecipientIds)
      ? notificationRecipientIds
      : [notificationRecipientIds];

    await this.prisma.notification_recipients.updateMany({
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
    const where = this.buildRecipientWhereClause(userId, {
      ...filters,
      unreadOnly: true,
    });

    const result = await this.prisma.notification_recipients.updateMany({
      where,
      data: { isRead: true },
    });

    return result.count;
  }

  /**
   * Toggle notification pin status
   */
  async togglePin(
    notificationRecipientId: string,
    userId: string
  ): Promise<boolean> {
    const notification = await this.prisma.notification_recipients.findFirst({
      where: { id: notificationRecipientId, userId },
      select: { isPinned: true },
    });

    if (!notification) {
      throw new Error("Notification not found or access denied");
    }

    const newPinStatus = !notification.isPinned;

    await this.prisma.notification_recipients.update({
      where: { id: notificationRecipientId },
      data: { isPinned: newPinStatus },
    });

    return newPinStatus;
  }

  /**
   * Toggle notification importance
   */
  async toggleImportance(
    notificationRecipientId: string,
    userId: string
  ): Promise<boolean> {
    const notification = await this.prisma.notification_recipients.findFirst({
      where: { id: notificationRecipientId, userId },
      select: { isImportant: true },
    });

    if (!notification) {
      throw new Error("Notification not found or access denied");
    }

    const newImportanceStatus = !notification.isImportant;

    await this.prisma.notification_recipients.update({
      where: { id: notificationRecipientId },
      data: { isImportant: newImportanceStatus },
    });

    return newImportanceStatus;
  }

  /**
   * Delete notification(s) for a user
   */
  async deleteNotifications(
    notificationRecipientIds: string | string[],
    userId: string
  ): Promise<number> {
    const ids = Array.isArray(notificationRecipientIds)
      ? notificationRecipientIds
      : [notificationRecipientIds];

    const result = await this.prisma.notification_recipients.deleteMany({
      where: {
        id: { in: ids },
        userId, // Security: ensure user owns these notifications
      },
    });

    return result.count;
  }

  /**
   * Clean up expired notification messages and recipients
   */
  async cleanupExpiredNotifications(): Promise<number> {
    // Delete recipients for expired messages
    const now = new Date();
    const expiredMessages = await this.prisma.notification_messages.findMany({
      where: { expiresAt: { lte: now } },
      select: { id: true },
    });
    const expiredIds = expiredMessages.map((m) => m.id);
    if (expiredIds.length > 0) {
      await this.prisma.notification_recipients.deleteMany({
        where: { messageId: { in: expiredIds } },
      });
      const result = await this.prisma.notification_messages.deleteMany({
        where: { id: { in: expiredIds } },
      });
      return result.count;
    }
    return 0;
  }

  // TODO: Implement notification preferences don't delete

  async getNotificationPreferences(
    userId: string
  ): Promise<NotificationPreferences | null> {
    // const preferences = await this.prisma.notification_preferences.findUnique({
    //   where: { userId_type: { userId, type: "user" } },
    // });
    // return preferences || null;
    return null;
  }

  // TODO: Implement notification preferences don't delete
  async updateNotificationPreferences(
    userId: string,
    preferences: NotificationPreferences
  ): Promise<NotificationPreferences> {
    // TODO: Implement notification preferences don't delete
    return preferences;
  }

  // Private helper methods

  private buildRecipientWhereClause(
    userId: string,
    filters: NotificationFilters
  ) {
    const where: any = { userId };
    if (filters.unreadOnly) {
      where.isRead = false;
    }
    if (filters.isImportant !== undefined) {
      where.isImportant = filters.isImportant;
    }
    if (filters.teamId) {
      where["message"] = { teamId: filters.teamId };
    }
    if (filters.campaignId) {
      where["message"] = {
        ...(where["message"] || {}),
        campaignId: filters.campaignId,
      };
    }
    // Add more filters as needed (category, provider, etc.)
    return where;
  }

  private transformNotification = (
    recipient: any
  ): NotificationWithActor & { provider: string } => {
    const message = recipient.message;
    const metadata = message.metadata ? message.metadata : undefined;
    let actor: NotificationActor | undefined = undefined;
    let provider: string = "system";
    if (message.actorSocialAccount) {
      actor = {
        socialAccountId: message.actorSocialAccount.id,
        name: message.actorSocialAccount.displayName || "",
        username: message.actorSocialAccount.username || "",
        provider: message.actorSocialAccount.provider,
        profileImageUrl:
          message.actorSocialAccount.profileImageUrl || undefined,
        isVerified: message.actorSocialAccount.metadata?.verified || false,
      };
      provider = message.actorSocialAccount.provider || "system";
    }
    return {
      id: recipient.id,
      userId: recipient.userId,
      type: message.type,
      title: message.title,
      content: message.content,
      sourceId: message.sourceId || undefined,
      sourceType: message.sourceType || undefined,
      metadata,
      isRead: recipient.isRead,
      isPinned: recipient.isPinned,
      isImportant: recipient.isImportant,
      createdAt: message.createdAt,
      expiresAt: message.expiresAt || undefined,
      actor,
      teamId: message.teamId || undefined,
      campaignId: message.campaignId || undefined,
      auctionId: message.auctionId || undefined,
      draftId: message.draftId || undefined,
      slotId: message.slotId || undefined,
      provider, // <-- add provider at the top level
    };
  };
}

// Factory function for service instantiation
export function createNotificationService(
  prismaClient?: PrismaClient
): PrismaNotificationService {
  const client = prismaClient || new PrismaClient();
  return new PrismaNotificationService(client);
}
