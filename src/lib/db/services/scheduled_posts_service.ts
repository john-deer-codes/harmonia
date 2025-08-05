import { Content, ContentProvider } from "@/types/drafts";
import { PrismaClient, DraftStatus } from "@prisma/client";

// Types for scheduled posts
export interface ScheduledDraft extends Content {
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
   */
  async getPendingScheduledDrafts(
    currentTime: Date = new Date(),
    limit: number = 50
  ): Promise<ScheduledDraft[]> {
    const pendingDrafts = await this.prisma.draft_team_posts.findMany({
      where: {
        status: "scheduled",
        scheduledFor: {
          lte: currentTime,
          not: null,
        },
      },
      include: {
        draft: {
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
        },
      },
      orderBy: [{ scheduledFor: "asc" }, { createdAt: "asc" }],
      take: limit,
    });

    // Transform the data to match ScheduledDraft interface
    return pendingDrafts.map((draftTeamPost) => {
      const draft = draftTeamPost.draft;
      const content = draft.content as ContentProvider;
      const metadata = draftTeamPost.metadata as any;

      return {
        // Content properties
        id: draft.id,
        socialAccountId: draft.socialAccountId,
        posts: content,
        status: draftTeamPost.status,
        slotId: draft.slotId || undefined,
        teamSlotId: draft.teamSlotId || undefined,
        tags: Array.isArray(metadata?.tags) ? metadata.tags : [],
        campaignId: draft.campaignId || undefined,
        teamId: draftTeamPost.teamId || undefined,
        scheduledFor: draftTeamPost.scheduledFor!,
        scheduledAt: draftTeamPost.scheduledAt || undefined,
        requiresApproval: draftTeamPost.requiresApproval,
        checklist: metadata?.checklist || undefined,
        metadata: metadata || undefined,
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,

        // Publishing-specific properties
        socialAccount: draft.socialAccount,
        team: draft.team,
      } as ScheduledDraft;
    });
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

    const overdueDrafts = await this.prisma.draft_team_posts.findMany({
      where: {
        status: "scheduled",
        scheduledFor: {
          lte: overdueTime,
          not: null,
        },
      },
      include: {
        draft: {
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
        },
      },
      orderBy: { scheduledFor: "asc" },
      take: limit,
    });

    // Transform the data to match ScheduledDraft interface
    return overdueDrafts.map((draftTeamPost) => {
      const draft = draftTeamPost.draft;
      const content = draft.content as ContentProvider;
      const metadata = draftTeamPost.metadata as any;

      return {
        // Content properties
        id: draft.id,
        socialAccountId: draft.socialAccountId,
        posts: content,
        status: draftTeamPost.status,
        slotId: draft.slotId || undefined,
        teamSlotId: draft.teamSlotId || undefined,
        tags: Array.isArray(metadata?.tags) ? metadata.tags : [],
        campaignId: draft.campaignId || undefined,
        teamId: draftTeamPost.teamId || undefined,
        scheduledFor: draftTeamPost.scheduledFor!,
        scheduledAt: draftTeamPost.scheduledAt || undefined,
        requiresApproval: draftTeamPost.requiresApproval,
        checklist: metadata?.checklist || undefined,
        metadata: metadata || undefined,
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,

        // Publishing-specific properties
        socialAccount: draft.socialAccount,
        team: draft.team,
      } as ScheduledDraft;
    });
  }

  /**
   * Update draft status after publishing attempt
   */
  async updateDraftAfterPublishing(
    draftId: string,
    teamId: string,
    createdAt: Date,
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
      updateData.publishError = [
        {
          error: error || "Unknown publishing error",
          timestamp: new Date().toISOString(),
        },
      ];
    }

    await this.prisma.draft_team_posts.update({
      where: {
        draftId_teamId: {
          draftId: draftId,
          teamId: teamId,
        },
      },
      data: updateData,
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
      this.prisma.draft_team_posts.count({
        where: {
          ...baseWhere,
          scheduledFor: { not: null },
        },
      }),
      // Successfully published
      this.prisma.draft_team_posts.count({
        where: {
          ...baseWhere,
          status: "published",
          publishedAt: { not: null },
        },
      }),
      // Still pending
      this.prisma.draft_team_posts.count({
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

    const overdue = await this.prisma.draft_team_posts.count({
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
    return this.prisma.draft_team_posts.findMany({
      where: {
        publishError: { not: undefined },
      },
      select: {
        draftId: true,
        teamId: true,
        status: true,
        scheduledFor: true,
        publishError: true,
        updatedAt: true,
        draft: {
          select: {
            socialAccountId: true,
            socialAccount: {
              select: {
                provider: true,
                username: true,
              },
            },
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

    const result = await this.prisma.draft_team_posts.updateMany({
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
