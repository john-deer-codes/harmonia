import { PrismaClient, StaggeredPostStatus } from "@prisma/client";
import { prismaDb } from "../prisma_service";

export interface StaggerSettings {
  enabled: boolean;
  intervalType: "minutes" | "hours" | "days";
  intervalValue: number;
  randomizeOffset: boolean;
  maxOffset: number; // Context-dependent: seconds for minutes, minutes for hours, hours for days
  startImmediately?: boolean; // If true, first post publishes immediately
}

export interface StaggeredPost {
  id: string;
  teamDraftDraftId: string;
  teamDraftTeamId: string;
  teamDraftCreatedAt: Date;
  postIndex: number;
  scheduledFor?: Date;
  status?: StaggeredPostStatus;
  publishedAt?: Date | null;
  platformPostId?: string | null;
  replyToPostId?: string | null;
  error?: string | null;
  retryCount?: number | null;
  metadata?: any;
  createdAt: Date;
  updatedAt: Date;
}

export interface StaggeredPostWithDraft extends StaggeredPost {
  draft_team_post: {
    draftId: string;
    teamId: string;
    createdAt: Date;
    draft: {
      id: string;
      content: any;
      socialAccountId: string;
      socialAccount: {
        id: string;
        accessToken: string;
        refreshToken?: string | null;
        expiresAt?: Date | null;
        provider: string;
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
    };
  };
}

export class StaggeredPostService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient = prismaDb) {
    this.prisma = prisma;
  }

  /**
   * Create staggered post schedule for a draft_team_post
   */
  async createStaggeredSchedule(
    teamDraftDraftId: string,
    teamDraftTeamId: string,
    teamDraftCreatedAt: Date,
    firstPostTime: Date,
    staggerSettings: StaggerSettings
  ): Promise<StaggeredPost[]> {
    // Get the draft_team_post and its draft
    const draftTeamPost = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId_createdAt: {
          draftId: teamDraftDraftId,
          teamId: teamDraftTeamId,
          createdAt: teamDraftCreatedAt,
        },
      },
      include: {
        draft: {
          select: {
            id: true,
            content: true,
            socialAccountId: true,
            socialAccount: {
              select: {
                id: true,
                accessToken: true,
                refreshToken: true,
                expiresAt: true,
                provider: true,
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
    });

    if (!draftTeamPost) {
      throw new Error(`Draft team post not found`);
    }

    const draft = draftTeamPost.draft;
    let posts;
    try {
      if (typeof draft.content === "string") {
        posts = JSON.parse(draft.content);
      } else {
        posts = draft.content;
      }
      if (!Array.isArray(posts)) {
        posts = [posts];
      }
    } catch (error) {
      console.error("Error parsing draft content:", error);
      throw new Error(`Invalid draft content format for draft ${draft.id}`);
    }

    const postCount = posts.length;
    if (postCount <= 1) {
      throw new Error(
        `Staggered posting requires at least 2 posts in the thread. Found ${postCount} posts.`
      );
    }

    const scheduledTimes = this.calculateStaggeredTimes(
      firstPostTime,
      postCount,
      staggerSettings
    );

    // Delete any existing staggered posts for this draft_team_post
    await this.prisma.staggered_posts.deleteMany({
      where: {
        teamDraftDraftId,
        teamDraftTeamId,
        teamDraftCreatedAt,
      },
    });

    // Create staggered post records for second and subsequent posts
    const staggeredPosts: StaggeredPost[] = [];
    for (let i = 1; i < postCount; i++) {
      const staggeredPost = await this.prisma.staggered_posts.create({
        data: {
          teamDraftDraftId,
          teamDraftTeamId,
          teamDraftCreatedAt,
          postIndex: i, // matches the original thread index
          scheduledFor: scheduledTimes[i],
          status: "scheduled",
        },
      });
      staggeredPosts.push(staggeredPost as StaggeredPost);
    }
    return staggeredPosts;
  }

  /**
   * Calculate staggered times based on settings
   */
  private calculateStaggeredTimes(
    startTime: Date,
    postCount: number,
    settings: StaggerSettings
  ): Date[] {
    const times: Date[] = [];

    // First post timing
    if (settings.startImmediately) {
      times.push(new Date()); // Immediate
    } else {
      times.push(startTime); // At specified time
    }

    // Calculate subsequent post times
    for (let i = 1; i < postCount; i++) {
      const baseDelay = this.getDelayInMs(
        settings.intervalType,
        settings.intervalValue
      );

      let randomOffset = 0;
      if (settings.randomizeOffset) {
        // Context-dependent random offset
        randomOffset = this.getRandomOffsetInMs(
          settings.intervalType,
          settings.maxOffset
        );
      }

      const nextTime = new Date(
        times[i - 1].getTime() + baseDelay + randomOffset
      );
      times.push(nextTime);
    }

    return times;
  }

  /**
   * Convert interval to milliseconds
   */
  private getDelayInMs(intervalType: string, intervalValue: number): number {
    switch (intervalType) {
      case "minutes":
        return intervalValue * 60 * 1000;
      case "hours":
        return intervalValue * 60 * 60 * 1000;
      case "days":
        return intervalValue * 24 * 60 * 60 * 1000;
      default:
        throw new Error(`Invalid interval type: ${intervalType}`);
    }
  }

  /**
   * Get random offset in milliseconds based on interval type
   * - Minutes: maxOffset in seconds
   * - Hours: maxOffset in minutes
   * - Days: maxOffset in hours
   */
  private getRandomOffsetInMs(intervalType: string, maxOffset: number): number {
    // Random multiplier between -1 and 1
    const randomMultiplier = Math.random() * 2 - 1;

    switch (intervalType) {
      case "minutes":
        // maxOffset is in seconds, convert to milliseconds
        return randomMultiplier * maxOffset * 1000;
      case "hours":
        // maxOffset is in minutes, convert to milliseconds
        return randomMultiplier * maxOffset * 60 * 1000;
      case "days":
        // maxOffset is in hours, convert to milliseconds
        return randomMultiplier * maxOffset * 60 * 60 * 1000;
      default:
        throw new Error(`Invalid interval type: ${intervalType}`);
    }
  }

  /**
   * Get pending staggered posts that should be published
   */
  async getPendingStaggeredPosts(
    currentTime: Date = new Date()
  ): Promise<StaggeredPostWithDraft[]> {
    const pendingPosts = await this.prisma.staggered_posts.findMany({
      where: {
        scheduledFor: { lte: currentTime },
        status: "scheduled",
      },
      include: {
        draft_team_posts: {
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
        },
      },
      orderBy: [{ scheduledFor: "asc" }, { postIndex: "asc" }],
    });

    // Filter out any results with null composite key fields
    return pendingPosts.filter(
      (p) =>
        p.teamDraftDraftId &&
        p.teamDraftTeamId &&
        p.teamDraftCreatedAt &&
        p.draft_team_posts
    ) as unknown as StaggeredPostWithDraft[];
  }

  /**
   * Update staggered post status
   */
  async updateStaggeredPostStatus(
    id: string,
    status: StaggeredPostStatus,
    updates: {
      publishedAt?: Date;
      platformPostId?: string;
      replyToPostId?: string;
      error?: string;
      retryCount?: number;
    } = {}
  ): Promise<void> {
    await this.prisma.staggered_posts.update({
      where: { id },
      data: {
        status,
        ...updates,
        updatedAt: new Date(),
      },
    });
  }

  /**
   * Get staggered posts for a draft_team_post
   */
  async getStaggeredPostsForDraft(
    teamDraftDraftId: string,
    teamDraftTeamId: string,
    teamDraftCreatedAt: Date
  ): Promise<StaggeredPost[]> {
    const posts = await this.prisma.staggered_posts.findMany({
      where: {
        teamDraftDraftId,
        teamDraftTeamId,
        teamDraftCreatedAt,
      },
      orderBy: { postIndex: "asc" },
    });

    // Filter out any results with null composite key fields
    return posts.filter(
      (p) => p.teamDraftDraftId && p.teamDraftTeamId && p.teamDraftCreatedAt
    ) as unknown as StaggeredPost[];
  }

  /**
   * Cancel all staggered posts for a draft_team_post
   */
  async cancelStaggeredPosts(
    teamDraftDraftId: string,
    teamDraftTeamId: string,
    teamDraftCreatedAt: Date
  ): Promise<void> {
    await this.prisma.staggered_posts.updateMany({
      where: {
        teamDraftDraftId,
        teamDraftTeamId,
        teamDraftCreatedAt,
        status: { in: ["scheduled", "pending"] },
      },
      data: {
        status: "cancelled",
        updatedAt: new Date(),
      },
    });
  }

  /**
   * Reschedule failed staggered posts
   */
  async rescheduleFailedPost(
    id: string,
    newScheduledTime: Date
  ): Promise<void> {
    await this.prisma.staggered_posts.update({
      where: { id },
      data: {
        status: "scheduled",
        scheduledFor: newScheduledTime,
        error: null,
        retryCount: { increment: 1 },
        updatedAt: new Date(),
      },
    });
  }

  /**
   * Get the previous post in a staggered thread for reply chaining
   */
  async getPreviousPostId(
    teamDraftDraftId: string,
    teamDraftTeamId: string,
    teamDraftCreatedAt: Date,
    currentPostIndex: number
  ): Promise<string | null> {
    if (currentPostIndex === 0) {
      return null; // First post, no previous post
    }

    const previousPost = await this.prisma.staggered_posts.findFirst({
      where: {
        teamDraftDraftId,
        teamDraftTeamId,
        teamDraftCreatedAt,
        postIndex: currentPostIndex - 1,
        status: "published",
      },
      select: {
        platformPostId: true,
      },
    });

    return previousPost?.platformPostId || null;
  }

  /**
   * Get the appropriate social account for posting
   * Uses team owner's social account for team drafts, draft creator's account for personal drafts
   */
  static getPostingSocialAccount(staggeredPost: StaggeredPostWithDraft) {
    // If it's a team draft, use the team owner's social account
    if (staggeredPost.draft_team_post.draft.team?.owner) {
      return staggeredPost.draft_team_post.draft.team.owner;
    }

    // Otherwise, use the draft creator's social account
    return staggeredPost.draft_team_post.draft.socialAccount;
  }

  /**
   * Get stagger settings from draft metadata
   */
  static getStaggerSettingsFromDraft(draft: {
    metadata?: any;
  }): StaggerSettings | null {
    if (!draft.metadata?.staggerSettings) {
      return null;
    }

    const settings = draft.metadata.staggerSettings;

    // Validate required fields
    if (
      typeof settings.enabled !== "boolean" ||
      !settings.intervalType ||
      typeof settings.intervalValue !== "number"
    ) {
      return null;
    }

    // Set context-dependent default maxOffset if not provided
    let defaultMaxOffset = settings.maxOffset;
    if (defaultMaxOffset === undefined) {
      switch (settings.intervalType) {
        case "minutes":
          defaultMaxOffset = 30; // 30 seconds for minute intervals
          break;
        case "hours":
          defaultMaxOffset = 15; // 15 minutes for hour intervals
          break;
        case "days":
          defaultMaxOffset = 2; // 2 hours for day intervals
          break;
        default:
          defaultMaxOffset = 30;
      }
    }

    return {
      enabled: settings.enabled,
      intervalType: settings.intervalType,
      intervalValue: settings.intervalValue,
      randomizeOffset: settings.randomizeOffset ?? false,
      maxOffset: defaultMaxOffset,
      startImmediately: settings.startImmediately ?? false,
    };
  }

  /**
   * Check if a draft has staggered posting enabled
   */
  static isStaggeredPostingEnabled(draft: { metadata?: any }): boolean {
    const settings = this.getStaggerSettingsFromDraft(draft);
    return settings?.enabled === true;
  }

  /**
   * Get user-friendly description of maxOffset unit based on interval type
   */
  static getOffsetUnit(intervalType: string): string {
    switch (intervalType) {
      case "minutes":
        return "seconds";
      case "hours":
        return "minutes";
      case "days":
        return "hours";
      default:
        return "seconds";
    }
  }

  /**
   * Get suggested maxOffset values for UI
   */
  static getSuggestedMaxOffsets(intervalType: string): number[] {
    switch (intervalType) {
      case "minutes":
        return [15, 30, 60, 120]; // seconds
      case "hours":
        return [5, 15, 30, 60]; // minutes
      case "days":
        return [1, 2, 4, 8]; // hours
      default:
        return [15, 30, 60, 120];
    }
  }

  /**
   * Get staggered posting statistics for a draft_team_post
   */
  async getStaggeredPostingStats(
    teamDraftDraftId: string,
    teamDraftTeamId: string,
    teamDraftCreatedAt: Date
  ) {
    const posts = await this.prisma.staggered_posts.findMany({
      where: {
        teamDraftDraftId,
        teamDraftTeamId,
        teamDraftCreatedAt,
      },
      select: {
        status: true,
        scheduledFor: true,
        publishedAt: true,
        postIndex: true,
      },
      orderBy: { postIndex: "asc" },
    });

    const stats = {
      total: posts.length,
      scheduled: 0,
      published: 0,
      failed: 0,
      cancelled: 0,
      pending: 0,
      nextPostTime: null as Date | null,
      lastPublishedTime: null as Date | null,
      progress: 0,
    };

    posts.forEach((post) => {
      stats[post.status as keyof typeof stats]++;

      if (post.status === "scheduled" && !stats.nextPostTime) {
        stats.nextPostTime = post.scheduledFor;
      }

      if (post.status === "published" && post.publishedAt) {
        stats.lastPublishedTime = post.publishedAt;
      }
    });

    stats.progress =
      stats.total > 0 ? Math.round((stats.published / stats.total) * 100) : 0;

    return stats;
  }
}

// Export singleton instance
export const staggeredPostService = new StaggeredPostService();
