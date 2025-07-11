import { PrismaClient, DraftStatus } from "@prisma/client";

// Types for scheduled posts
export interface ScheduledDraft {
  id: string;
  socialAccountId: string;
  provider: string;
  content: any; // JSON content
  status: DraftStatus;
  scheduledFor: Date;
  slotId?: string | null;
  campaignId?: string | null;
  teamId?: string | null;
  requiresApproval: boolean;
  metadata?: any;
  createdAt: Date;
  updatedAt: Date;

  // Include related data for publishing
  socialAccount: {
    id: string;
    accessToken: string;
    refreshToken?: string | null;
    expiresAt?: Date | null;
    provider: string;
    userId: string;
  };
  team?: {
    id: string;
    owner: {
      id: string;
      accessToken: string;
      refreshToken?: string | null;
      expiresAt?: Date | null;
      provider: string;
    };
  } | null;
}

export interface SchedulingResult {
  success: boolean;
  draftId: string;
  scheduledFor: Date;
  error?: string;
  platformPostIds?: string[];
}

export interface PublishingStats {
  totalProcessed: number;
  successful: number;
  failed: number;
  results: SchedulingResult[];
}

export class ScheduledPostsService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Get all drafts that are scheduled for publishing at or before the given time
   * Excludes staggered posts (handled by StaggeredPostService)
   */
  async getPendingScheduledDrafts(
    currentTime: Date = new Date(),
    limit: number = 50
  ): Promise<ScheduledDraft[]> {
    const pendingDrafts = await this.prisma.drafts.findMany({
      where: {
        status: "scheduled",
        scheduledFor: {
          lte: currentTime,
          not: null,
        },
        // Exclude drafts that have staggered posting enabled
        OR: [
          { staggered_posts: { none: {} } }, // No staggered posts
          {
            metadata: {
              path: ["staggerSettings", "enabled"],
              equals: false,
            },
          }, // Stagger settings disabled
          {
            metadata: {
              path: ["staggerSettings"],
              equals: undefined,
            },
          }, // No stagger settings
        ],
      },
      include: {
        socialAccount: {
          select: {
            id: true,
            accessToken: true,
            refreshToken: true,
            expiresAt: true,
            provider: true,
            userId: true,
          },
        },
        team: {
          select: {
            id: true,
            owner: {
              select: {
                id: true,
                accessToken: true,
                refreshToken: true,
                expiresAt: true,
                provider: true,
              },
            },
          },
        },
      },
      orderBy: [{ scheduledFor: "asc" }, { createdAt: "asc" }],
      take: limit,
    });

    return pendingDrafts as ScheduledDraft[];
  }

  /**
   * Get overdue drafts that failed to publish on time
   */
  async getOverdueDrafts(
    overdueThresholdMinutes: number = 15,
    limit: number = 25
  ): Promise<ScheduledDraft[]> {
    const overdueTime = new Date();
    overdueTime.setMinutes(overdueTime.getMinutes() - overdueThresholdMinutes);

    const overdueDrafts = await this.prisma.drafts.findMany({
      where: {
        status: "scheduled",
        scheduledFor: {
          lte: overdueTime,
          not: undefined,
        },
        // Exclude staggered posts
        staggered_posts: { none: {} },
      },
      include: {
        socialAccount: {
          select: {
            id: true,
            accessToken: true,
            refreshToken: true,
            expiresAt: true,
            provider: true,
            userId: true,
          },
        },
        team: {
          select: {
            id: true,
            owner: {
              select: {
                id: true,
                accessToken: true,
                refreshToken: true,
                expiresAt: true,
                provider: true,
              },
            },
          },
        },
      },
      orderBy: { scheduledFor: "asc" },
      take: limit,
    });

    return overdueDrafts as ScheduledDraft[];
  }

  /**
   * Schedule a draft for future publishing
   */
  async scheduleDraft(
    draftId: string,
    scheduledFor: Date,
    updateMetadata?: any
  ): Promise<void> {
    const updateData: any = {
      status: "scheduled" as DraftStatus,
      scheduledFor,
      scheduledAt: new Date(),
      updatedAt: new Date(),
    };

    if (updateMetadata) {
      const existingDraft = await this.prisma.drafts.findUnique({
        where: { id: draftId },
        select: { metadata: true },
      });

      updateData.metadata = {
        ...((existingDraft?.metadata as any) || {}),
        ...updateMetadata,
      };
    }

    await this.prisma.drafts.update({
      where: { id: draftId },
      data: updateData,
    });
  }

  /**
   * Update draft status after publishing attempt
   */
  async updateDraftAfterPublishing(
    draftId: string,
    success: boolean,
    platformPostIds?: string[],
    error?: string
  ): Promise<void> {
    const updateData: any = {
      updatedAt: new Date(),
    };

    if (success) {
      updateData.status = "published" as DraftStatus;
      updateData.publishedAt = new Date();
      if (platformPostIds) {
        updateData.platformPostIds = platformPostIds;
      }
      // Clear any previous publish errors
      updateData.publishError = null;
    } else {
      // Keep as scheduled but record the error
      updateData.status = "scheduled" as DraftStatus;

      // Get existing errors
      const existingDraft = await this.prisma.drafts.findUnique({
        where: { id: draftId },
        select: { publishError: true },
      });

      const existingErrors = Array.isArray(existingDraft?.publishError)
        ? existingDraft.publishError
        : [];

      updateData.publishError = [
        ...existingErrors,
        {
          error: error || "Unknown publishing error",
          timestamp: new Date().toISOString(),
        },
      ];
    }

    await this.prisma.drafts.update({
      where: { id: draftId },
      data: updateData,
    });
  }

  /**
   * Cancel a scheduled draft
   */
  async cancelScheduledDraft(draftId: string): Promise<void> {
    await this.prisma.drafts.update({
      where: { id: draftId },
      data: {
        status: "draft" as DraftStatus,
        scheduledFor: null,
        scheduledAt: null,
        cancelledAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }

  /**
   * Reschedule a draft to a new time
   */
  async rescheduleDraft(draftId: string, newScheduledFor: Date): Promise<void> {
    await this.prisma.drafts.update({
      where: { id: draftId },
      data: {
        scheduledFor: newScheduledFor,
        scheduledAt: new Date(),
        updatedAt: new Date(),
        // Clear previous publish errors when rescheduling
        publishError: undefined,
      },
    });
  }

  /**
   * Get scheduling statistics for monitoring
   */
  async getSchedulingStats(
    fromDate?: Date,
    toDate?: Date
  ): Promise<{
    totalScheduled: number;
    published: number;
    failed: number;
    pending: number;
    overdue: number;
  }> {
    const baseWhere: any = {};

    if (fromDate || toDate) {
      baseWhere.scheduledFor = {};
      if (fromDate) baseWhere.scheduledFor.gte = fromDate;
      if (toDate) baseWhere.scheduledFor.lte = toDate;
    }

    const [totalScheduled, published, pending] = await Promise.all([
      // Total that were scheduled
      this.prisma.drafts.count({
        where: {
          ...baseWhere,
          scheduledFor: { not: null },
        },
      }),
      // Successfully published
      this.prisma.drafts.count({
        where: {
          ...baseWhere,
          status: "published",
          publishedAt: { not: null },
        },
      }),
      // Still pending
      this.prisma.drafts.count({
        where: {
          ...baseWhere,
          status: "scheduled",
          scheduledFor: { not: null },
        },
      }),
    ]);

    // Get overdue (scheduled more than 15 minutes ago but not published)
    const overdueTime = new Date();
    overdueTime.setMinutes(overdueTime.getMinutes() - 15);

    const overdue = await this.prisma.drafts.count({
      where: {
        status: "scheduled",
        scheduledFor: {
          lte: overdueTime,
          not: null,
        },
      },
    });

    const failed = totalScheduled - published - pending;

    return {
      totalScheduled,
      published,
      failed: Math.max(0, failed),
      pending,
      overdue,
    };
  }

  /**
   * Get drafts with publish errors for debugging
   */
  async getDraftsWithErrors(limit: number = 20): Promise<any[]> {
    return this.prisma.drafts.findMany({
      where: {
        publishError: { not: undefined },
      },
      select: {
        id: true,
        socialAccountId: true,
        status: true,
        scheduledFor: true,
        publishError: true,
        updatedAt: true,
        socialAccount: {
          select: {
            provider: true,
            username: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: limit,
    });
  }

  /**
   * Clean up old publish errors (for maintenance)
   */
  async cleanupOldErrors(olderThanDays: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const result = await this.prisma.drafts.updateMany({
      where: {
        publishError: { not: undefined },
        updatedAt: { lte: cutoffDate },
      },
      data: {
        publishError: undefined,
      },
    });

    return result.count;
  }

  /**
   * Get the appropriate social account for posting
   * Prioritizes team owner if the draft is team-based, otherwise uses draft creator
   */
  static getPostingSocialAccount(draft: ScheduledDraft): {
    id: string;
    accessToken: string;
    refreshToken?: string | null;
    provider: string;
  } {
    // If team-based and team owner has valid tokens, use team owner
    if (draft.team?.owner?.accessToken) {
      return {
        id: draft.team.owner.id,
        accessToken: draft.team.owner.accessToken,
        refreshToken: draft.team.owner.refreshToken,
        provider: draft.team.owner.provider,
      };
    }

    // Otherwise use the draft creator's social account
    return {
      id: draft.socialAccount.id,
      accessToken: draft.socialAccount.accessToken,
      refreshToken: draft.socialAccount.refreshToken,
      provider: draft.socialAccount.provider,
    };
  }
}

// Create singleton instance
export const scheduledPostsService = new ScheduledPostsService(
  new PrismaClient()
);
 