// import { Notification } from "@/lib/types/notifications";
import { PrismaClient } from "@prisma/client";
import {
  Notification,
  NotificationPreferences,
  NotificationType,
} from "@/lib/types/notifications";
import { nanoid } from "nanoid";
import { AuctionWithDetails } from "./auction_service";

const SYSTEMID = "1894446219893620737";
const SYSTEMUSERNAME = "useHarmonia";
const SYSTEMPROFILEURL =
  "https://pbs.twimg.com/profile_images/1923064809769078785/8ESm8uPf_normal.jpg";
const SYSTEMNAME = "Harmonia";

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
      actorId: notification.actorId!,
      actorName: notification.actorName!,
      actorUsername: notification.actorUsername!,
      actorProfileUrl: notification.actorProfileUrl!,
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
    auctionTitle: string,
    bidderId: string,
    bidderUsername: string,
    bidderProfileUrl: string,
    bidderName: string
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
      actorId: bidderId,
      actorName: bidderName,
      actorProfileUrl: bidderProfileUrl,
      actorUsername: bidderUsername,
    });
  }

  async createOutbidNotification(
    auction: AuctionWithDetails,
    userId: string,
    newBidAmount: number,
    bidderId: string,
    bidderUsername: string,
    bidderProfileUrl: string,
    bidderName: string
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
      actorId: bidderId,
      actorName: bidderName,
      actorProfileUrl: bidderProfileUrl,
      actorUsername: bidderUsername,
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
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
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
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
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
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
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
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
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
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
    });
  }

  // Campaign created notification (for campaign owner)
  async createCampaignCreatedNotification(
    campaignId: string,
    ownerId: string,
    campaignName: string
  ): Promise<void> {
    await this.createNotification({
      userId: ownerId,
      type: "campaign_created",
      title: `Campaign Created`,
      content: `Your campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has been successfully created and is now live.`,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: false,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
    });
  }

  // Campaign updated notification (for campaign owner)
  async createCampaignUpdatedNotification(
    campaignId: string,
    ownerId: string,
    campaignName: string,
    updatedFields: string[]
  ): Promise<void> {
    const fieldsText =
      updatedFields.length > 1
        ? `${updatedFields.slice(0, -1).join(", ")} and ${updatedFields.slice(-1)}`
        : updatedFields[0];

    await this.createNotification({
      userId: ownerId,
      type: "campaign_updated",
      title: `Campaign Updated`,
      content: `Your campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has been updated. Changes: ${fieldsText}.`,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: false,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID, //TODO: Should be updater info
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
    });
  }

  // Campaign verified notification (for campaign owner)
  async createCampaignVerifiedNotification(
    campaignId: string,
    ownerId: string,
    campaignName: string
  ): Promise<void> {
    await this.createNotification({
      userId: ownerId,
      type: "campaign_verified",
      title: `Campaign Verified`,
      content: `Your campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has been verified and is now accepting applications.`,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
    });
  }

  // Creator joined campaign notification (for campaign owner)
  async createCreatorJoinedNotification(
    campaignId: string,
    ownerId: string,
    campaignName: string,
    creatorName: string,
    creatorId: string,
    creatorProfileUrl: string,
    creatorUsername: string
  ): Promise<void> {
    await this.createNotification({
      userId: ownerId,
      type: "creator_joined",
      title: `New Creator Joined`,
      content: `<a href='/profile/${creatorId}'>${creatorName}</a> has been approved and joined your campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a>.`,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: creatorId,
      actorName: creatorName,
      actorProfileUrl: creatorProfileUrl,
      actorUsername: creatorUsername,
    });
  }

  /**
   * Campaign content submitted notification (for campaign owners)
   */
  async createCampaignContentSubmittedNotification(
    campaignId: string,
    campaignOwnerId: string,
    campaignName: string,
    creatorName: string,
    creatorId: string,
    creatorUsername: string,
    creatorProfileUrl: string,
    sharedDraftAccessToken?: string
  ): Promise<void> {
    let content = `${creatorName} has submitted content for your campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a>.`;

    if (sharedDraftAccessToken) {
      content += ` <a href='/shared/${sharedDraftAccessToken}'>Review the submitted content</a>.`;
    }

    await this.createNotification({
      userId: campaignOwnerId,
      type: "content_submitted",
      title: "Campaign Content Submitted",
      content,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: creatorId,
      actorName: creatorName,
      actorUsername: creatorUsername,
      actorProfileUrl: creatorProfileUrl,
    });
  }

  /**
   * Campaign content revision requested notification (for creators)
   */
  async createCampaignRevisionRequestedNotification(
    campaignId: string,
    creatorId: string,
    campaignName: string,
    campaignOwnerName: string,
    campaignOwnerId: string,
    campaignOwnerUsername: string,
    campaignOwnerProfileUrl: string,
    revisionsUsed: number,
    maxRevisions: number,
    rejectionReason?: string,
    sharedDraftAccessToken?: string
  ): Promise<void> {
    let content = `${campaignOwnerName} has requested revisions for your content in campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a>.`;

    content += ` <span style="display: inline-block; margin-top: 8px; font-weight: medium; color: #e7e9ea;">Revisions remaining: <span style="color: #1da1f2;">${maxRevisions - revisionsUsed}</span></span>`;

    if (rejectionReason) {
      content += ` <div style="margin-top: 12px; margin-bottom: 12px; padding: 12px; border-radius: 12px; background-color: #16181c; border: 1px solid #2f3336; color: #e7e9ea; font-size: 14px;">${rejectionReason}</div>`;
    }

    if (sharedDraftAccessToken) {
      content += ` <a href='/content/compose/twitter/?content=${sharedDraftAccessToken}' style="display: inline-block; background-color: #1da1f2; color: white; padding: 10px 16px; border-radius: 9999px; text-decoration: none; font-weight: medium; font-size: 14px; text-align: center; transition: background-color 0.2s;">Edit your content</a>`;
    }

    await this.createNotification({
      userId: creatorId,
      type: "revision_requested",
      title: "Campaign Content Revision Requested",
      content,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: campaignOwnerId,
      actorName: campaignOwnerName,
      actorUsername: campaignOwnerUsername,
      actorProfileUrl: campaignOwnerProfileUrl,
      metadata: {
        rejectionReason,
        revisionsUsed,
        maxRevisions,
      },
    });
  }

  /**
   * Campaign content approved and scheduled notification (for creators)
   */
  async createCampaignContentApprovedNotification(
    campaignId: string,
    creatorId: string,
    campaignName: string,
    campaignOwnerName: string,
    campaignOwnerId: string,
    campaignOwnerUsername: string,
    campaignOwnerProfileUrl: string,
    scheduledFor: string
  ): Promise<void> {
    const scheduledDate = new Date(scheduledFor).toLocaleDateString();

    const content = `Congratulations! ${campaignOwnerName} has approved your content for campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> and it has been scheduled for publication on ${scheduledDate}.`;

    await this.createNotification({
      userId: creatorId,
      type: "content_approved",
      title: "Campaign Content Approved & Scheduled",
      content,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: campaignOwnerId,
      actorName: campaignOwnerName,
      actorUsername: campaignOwnerUsername,
      actorProfileUrl: campaignOwnerProfileUrl,
      metadata: {
        scheduledFor,
      },
    });
  }

  /**
   * Campaign content published notification (for both creators and campaign owners)
   */
  async createCampaignContentPublishedNotification(
    campaignId: string,
    userId: string,
    campaignName: string,
    creatorName: string,
    isForCreator: boolean = true,
    twitterPostIds?: string[]
  ): Promise<void> {
    const title = isForCreator
      ? "Your Campaign Content is Live!"
      : "Campaign Content Published";

    let content = isForCreator
      ? `Your content for campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has been successfully published to Twitter.`
      : `${creatorName}'s content for campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has been published to Twitter.`;

    if (twitterPostIds && twitterPostIds.length > 0) {
      const twitterLinks = twitterPostIds
        .map(
          (id) =>
            `<a href='https://twitter.com/i/web/status/${id}' target='_blank'>View post</a>`
        )
        .join(", ");
      content += ` ${twitterLinks}`;
    }

    await this.createNotification({
      userId,
      type: "content_published",
      title,
      content,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorUsername: SYSTEMUSERNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      metadata: {
        twitterPostIds,
      },
    });
  }

  /**
   * Campaign deadline reminder notification (for creators)
   */
  async createCampaignDeadlineReminderNotification(
    campaignId: string,
    creatorId: string,
    campaignName: string,
    deadlineDate: string,
    daysRemaining: number
  ): Promise<void> {
    const urgencyLevel =
      daysRemaining <= 1
        ? "urgent"
        : daysRemaining <= 3
          ? "important"
          : "normal";

    let title = "Campaign Deadline Reminder";
    if (daysRemaining <= 1) {
      title = "⚠️ Campaign Deadline Tomorrow!";
    } else if (daysRemaining <= 3) {
      title = "📅 Campaign Deadline Approaching";
    }

    const content = `Campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> ends in ${daysRemaining} day${daysRemaining !== 1 ? "s" : ""}. ${daysRemaining <= 1 ? "Please submit your content as soon as possible!" : "Make sure to submit your content before the deadline."}`;

    await this.createNotification({
      userId: creatorId,
      type: "campaign_updated",
      title,
      content,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: daysRemaining <= 1,
      isImportant: daysRemaining <= 3,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorUsername: SYSTEMUSERNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      metadata: {
        daysRemaining,
        urgencyLevel,
      },
    });
  }

  /**
   * Campaign metrics updated notification (for creators when performance bonuses are involved)
   */
  async createCampaignMetricsUpdatedNotification(
    campaignId: string,
    creatorId: string,
    campaignName: string,
    currentEngagement: number,
    targetEngagement: number,
    progressPercentage: number,
    bonusEligible: boolean = false
  ): Promise<void> {
    let title = "Campaign Performance Update";
    let content = `Your content performance for campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has been updated. Current engagement: ${currentEngagement}, Progress: ${progressPercentage}%`;

    if (bonusEligible) {
      title = "🎉 Performance Bonus Milestone Reached!";
      content = `Excellent work! Your content for campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has reached ${progressPercentage}% of the target engagement. You're eligible for performance bonuses!`;
    }

    await this.createNotification({
      userId: creatorId,
      type: "metrics_updated",
      title,
      content,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: bonusEligible,
      isImportant: bonusEligible,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorUsername: SYSTEMUSERNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      metadata: {
        currentEngagement,
        targetEngagement,
        progressPercentage,
        bonusEligible,
      },
    });
  }

  // Payment processed notification (for creators)
  async createPaymentProcessedNotification(
    campaignId: string,
    creatorId: string,
    campaignName: string,
    amount: number,
    paymentType: "base" | "bonus" = "base"
  ): Promise<void> {
    const typeText = paymentType === "bonus" ? "bonus payment" : "base payment";

    await this.createNotification({
      userId: creatorId,
      type: "payment_processed",
      title: `Payment Processed`,
      content: `Your ${typeText} of $${amount} for campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has been processed.`,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
    });
  }

  // Bonus paid notification (for creators)
  async createBonusPaidNotification(
    campaignId: string,
    creatorId: string,
    campaignName: string,
    bonusAmount: number,
    engagementMetric: string
  ): Promise<void> {
    await this.createNotification({
      userId: creatorId,
      type: "bonus_paid",
      title: `Performance Bonus Earned!`,
      content: `Congratulations! You've earned a $${bonusAmount} bonus for <a href='/campaigns/${campaignId}'>"${campaignName}"</a> based on your ${engagementMetric} performance.`,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
    });
  }

  // Funds reclaimed notification (for campaign owners)
  async createFundsReclaimedNotification(
    campaignId: string,
    ownerId: string,
    campaignName: string,
    reclaimedAmount: number
  ): Promise<void> {
    await this.createNotification({
      userId: ownerId,
      type: "funds_reclaimed",
      title: `Campaign Funds Reclaimed`,
      content: `$${reclaimedAmount} has been reclaimed from your campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> due to campaign completion or cancellation.`,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
    });
  }

  // Campaign application received notification (for campaign owners)
  async createCampaignApplicationNotification(
    campaignId: string,
    ownerId: string,
    campaignName: string,
    applicantName: string,
    applicantId: string,
    applicantUsername: string,
    applicantProfileUrl: string
  ): Promise<void> {
    await this.createNotification({
      userId: ownerId,
      type: "creator_joined", // Using existing type as it's the closest match
      title: `New Campaign Application`,
      content: `<a href='/profile/${applicantId}'>${applicantName}</a> has applied to your campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a>. <a href='/campaigns/${campaignId}/applications'>Review their application</a> to approve or reject.`,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: applicantId,
      actorName: applicantName,
      actorUsername: applicantUsername,
      actorProfileUrl: applicantProfileUrl,
    });
  }

  // Campaign application status notification (for creators)
  async createApplicationStatusNotification(
    campaignId: string,
    creatorId: string,
    campaignName: string,
    status: "approved" | "rejected",
    reviewerId: string,
    reviewerName: string,
    reviewerUsername: string,
    reviewerProfileUrl: string,
    rejectionReason?: string,
    draftAccessToken?: string
  ): Promise<void> {
    const isApproved = status === "approved";
    const title = isApproved ? "Application Approved!" : "Application Update";
    let content = isApproved
      ? `Congratulations! Your application for <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has been approved.`
      : `Your application for <a href='/campaigns/${campaignId}'>"${campaignName}"</a> was not accepted this time.`;

    if (isApproved && draftAccessToken) {
      content += ` <a href='/content/compose/twitter/?content=${draftAccessToken}'>Start creating your content</a>.`;
    } else if (isApproved) {
      content += ` You can now start creating content.`;
    }

    if (!isApproved && rejectionReason) {
      content += ` Reason: ${rejectionReason}`;
    }

    await this.createNotification({
      userId: creatorId,
      type: isApproved ? "creator_joined" : "campaign_updated",
      title,
      content,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: reviewerId,
      actorName: reviewerName,
      actorUsername: reviewerUsername,
      actorProfileUrl: reviewerProfileUrl,
    });
  }

  // Content revision requested notification (for creators)
  async createRevisionRequestedNotification(
    campaignId: string,
    creatorId: string,
    campaignName: string,
    contentId: string,
    reviserId: string,
    reviserName: string,
    reviserUsername: string,
    reviserProfileUrl: string,
    revisionNote?: string
  ): Promise<void> {
    let content = `Revision requested for your content in campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a>.`;

    if (revisionNote) {
      content += ` Note: ${revisionNote}`;
    }

    content += ` <a href='/content/edit/${contentId}'>Edit your content</a>.`;

    await this.createNotification({
      userId: creatorId,
      type: "revision_requested",
      title: `Content Revision Requested`,
      content,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: reviserId,
      actorName: reviserName,
      actorUsername: reviserUsername,
      actorProfileUrl: reviserProfileUrl,
    });
  }

  // Content revision completed notification (for campaign owners)
  async createRevisionCompletedNotification(
    campaignId: string,
    ownerId: string,
    campaignName: string,
    creatorName: string,
    creatorId: string,
    creatorProfileUrl: string,
    creatorUsername: string,
    contentId: string
  ): Promise<void> {
    await this.createNotification({
      userId: ownerId,
      type: "revision_completed",
      title: `Content Revision Completed`,
      content: `<a href='/profile/${creatorId}'>${creatorName}</a> has completed revisions for their content in campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a>. <a href='/campaigns/${campaignId}/content/${contentId}'>Review the updated content</a>.`,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: creatorId,
      actorName: creatorName,
      actorProfileUrl: creatorProfileUrl,
      actorUsername: creatorUsername,
    });
  }

  // Campaign ended notification
  async createCampaignEndedNotification(
    campaignId: string,
    userId: string,
    campaignName: string,
    isOwner: boolean = false
  ): Promise<void> {
    const title = isOwner ? "Campaign Ended" : "Campaign Completed";
    const content = isOwner
      ? `Your campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has ended. Review final results and process payments.`
      : `Campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> has ended. Thank you for your participation!`;

    await this.createNotification({
      userId,
      type: "campaign_updated",
      title,
      content,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
    });
  }

  // Campaign starting reminder notification
  async createCampaignStartingReminderNotification(
    campaignId: string,
    creatorId: string,
    campaignName: string,
    startDate: string
  ): Promise<void> {
    await this.createNotification({
      userId: creatorId,
      type: "campaign_updated",
      title: `Campaign Starting Soon`,
      content: `Campaign <a href='/campaigns/${campaignId}'>"${campaignName}"</a> starts in less than 24 hours. Make sure you're ready to create content!`,
      sourceId: campaignId,
      sourceType: "campaign",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: SYSTEMID,
      actorName: SYSTEMNAME,
      actorProfileUrl: SYSTEMPROFILEURL,
      actorUsername: SYSTEMUSERNAME,
    });
  }
}

// Helper function to create the service with a singleton-like approach
export function createNotificationService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaNotificationService(client);
}
