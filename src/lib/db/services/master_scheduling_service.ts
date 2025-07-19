import { PrismaClient } from "@prisma/client";
import {
  ScheduledPostsService,
  ScheduledDraft,
  PublishingStats,
} from "./scheduled_posts_service";
import {
  StaggeredPostService,
  StaggeredPostWithDraft,
} from "./staggered_posts_service";
import { publishSinglePost, publishThread } from "../../publisher/twitter";
import { ContentMetadata, ContentPost, ContentProvider } from "@/types/drafts";

// Configuration for scheduling priorities and limits
export interface SchedulingConfig {
  maxDraftsPerRun: number;
  maxStaggeredPostsPerRun: number;
  prioritizeFailedRetries: boolean;
  retryDelayMinutes: number;
  maxRetryAttempts: number;
  rateLimitDelayMs: number;
}

export interface SchedulingRunResult {
  timestamp: Date;
  totalProcessed: number;
  successful: number;
  failed: number;
  regularDrafts: {
    processed: number;
    successful: number;
    failed: number;
    results: Array<{
      draftId: string;
      success: boolean;
      error?: string;
      platformPostIds?: string[];
    }>;
  };
  staggeredPosts: {
    processed: number;
    successful: number;
    failed: number;
    results: Array<{
      postId: string;
      draftId: string;
      postIndex: number;
      success: boolean;
      error?: string;
      platformPostId?: string;
    }>;
  };
  performance: {
    durationMs: number;
    averageProcessingTimeMs: number;
    rateLimitHits: number;
  };
}

export class MasterSchedulingService {
  private prisma: PrismaClient;
  private scheduledPostsService: ScheduledPostsService;
  private staggeredPostService: StaggeredPostService;
  private config: SchedulingConfig;

  constructor(
    prismaClient: PrismaClient,
    config: Partial<SchedulingConfig> = {}
  ) {
    this.prisma = prismaClient;
    this.scheduledPostsService = new ScheduledPostsService(prismaClient);
    this.staggeredPostService = new StaggeredPostService(prismaClient);

    // Default configuration
    this.config = {
      maxDraftsPerRun: 25,
      maxStaggeredPostsPerRun: 50,
      prioritizeFailedRetries: true,
      retryDelayMinutes: 5,
      maxRetryAttempts: 3,
      rateLimitDelayMs: 1000,
      ...config,
    };
  }

  /**
   * Process regular scheduled drafts (non-staggered)
   */
  async processRegularScheduledDrafts(currentTime: Date = new Date()): Promise<{
    processed: number;
    successful: number;
    failed: number;
    results: Array<{
      draftId: string;
      success: boolean;
      error?: string;
      platformPostIds?: string[];
    }>;
  }> {
    // Get pending regular drafts
    const pendingDrafts =
      await this.scheduledPostsService.getPendingScheduledDrafts(
        currentTime,
        this.config.maxDraftsPerRun
      );

    if (pendingDrafts.length === 0) {
      return {
        processed: 0,
        successful: 0,
        failed: 0,
        results: [],
      };
    }

    return await this.processRegularDrafts(pendingDrafts);
  }

  /**
   * Process staggered scheduled posts
   */
  async processStaggeredScheduledPosts(
    currentTime: Date = new Date()
  ): Promise<{
    processed: number;
    successful: number;
    failed: number;
    results: Array<{
      postId: string;
      draftId: string;
      postIndex: number;
      success: boolean;
      error?: string;
      platformPostId?: string;
    }>;
  }> {
    // Get pending staggered posts
    const pendingStaggeredPosts =
      await this.staggeredPostService.getPendingStaggeredPosts(currentTime);

    if (pendingStaggeredPosts.length === 0) {
      return {
        processed: 0,
        successful: 0,
        failed: 0,
        results: [],
      };
    }

    return await this.processStaggeredPosts(pendingStaggeredPosts);
  }

  /**
   * Process regular drafts first (higher priority for single posts)
   */
  private async processRegularDrafts(drafts: ScheduledDraft[]): Promise<{
    processed: number;
    successful: number;
    failed: number;
    results: Array<{
      draftId: string;
      success: boolean;
      error?: string;
      platformPostIds?: string[];
    }>;
  }> {
    const results = {
      processed: 0,
      successful: 0,
      failed: 0,
      results: [] as Array<{
        draftId: string;
        success: boolean;
        error?: string;
        platformPostIds?: string[];
      }>,
    };

    for (const draft of drafts) {
      results.processed++;

      try {
        // 1. Check the metadata for the draft
        const metadata: ContentMetadata = draft.metadata;
        const allTeamPosts: Array<{
          id: string;
          draftId: string;
          teamId: string;
          createdAt: Date;
          scheduledFor?: Date;
        }> = [];

        // Declare firstPostPlatformId at the beginning so it's available throughout
        let firstPostPlatformId: string | undefined;

        // 2. Handle stagger settings if enabled
        if (metadata?.staggerSettings?.enabled) {
          // Get the appropriate social account for posting - use team owner directly
          const postingSocialAccount = draft.team?.owner || draft.socialAccount;

          // Parse content to get posts
          let posts: ContentPost[] = [];
          try {
            const content = draft.content as ContentProvider;
            const provider =
              postingSocialAccount.provider as keyof ContentProvider;
            posts = content[provider] || [];
            if (!Array.isArray(posts)) {
              posts = [posts];
            }
          } catch (error) {
            throw new Error(
              `Invalid draft content format for draft ${draft.id}`
            );
          }

          // Publish the first post immediately if startImmediately is true
          if (metadata.staggerSettings.startImmediately && posts.length > 0) {
            const firstPost = posts[0];

            // TODO: Add support for other providers
            // TODO: need to include whole content and media
            const response = await publishSinglePost(
              firstPost.content,
              postingSocialAccount
            );
            firstPostPlatformId = response.data.id;
          }

          // Create staggered posts for remaining posts (if more than 1 post)
          if (posts.length > 1) {
            const staggerSettings = metadata.staggerSettings;
            const firstPostTime = new Date();

            // Create staggered schedule for posts 1 to n (skip first if startImmediately)
            const startIndex = metadata.staggerSettings.startImmediately
              ? 1
              : 0;
            const postCount = posts.length - startIndex;

            if (postCount > 0) {
              // Create staggered schedule for the main team
              const mainTeamSchedule = {
                teamDraftDraftId: draft.id,
                teamDraftTeamId: draft.teamId!,
                teamDraftCreatedAt: draft.createdAt,
                firstPostTime,
                staggerSettings,
                posts,
                includeFirstPost: !metadata.staggerSettings?.startImmediately,
              };

              await this.staggeredPostService.createBatchStaggeredSchedules([
                mainTeamSchedule,
              ]);
            }

            // Create auto retweets for the first post if enabled
            if (metadata?.autoRTSettings?.enabled) {
              const { PrismaRetweetsService } = await import(
                "./retweets_service"
              );
              const retweetsServiceInstance = new PrismaRetweetsService(
                this.prisma
              );

              const baseTime = draft.scheduledFor || new Date();
              const retweetInputs = metadata.autoRTSettings.retweets.map(
                (rt) => {
                  let scheduledFor = new Date(baseTime);
                  if (rt.type === "hours" && rt.value) {
                    scheduledFor = new Date(
                      baseTime.getTime() + rt.value * 60 * 60 * 1000
                    );
                  } else if (
                    rt.type === "days-hours" &&
                    rt.days !== undefined &&
                    rt.hours !== undefined
                  ) {
                    scheduledFor = new Date(
                      baseTime.getTime() +
                        (rt.days * 24 + rt.hours) * 60 * 60 * 1000
                    );
                  } else if (
                    rt.type === "days-time" &&
                    rt.days !== undefined &&
                    rt.time
                  ) {
                    scheduledFor = new Date(
                      baseTime.getTime() + rt.days * 24 * 60 * 60 * 1000
                    );
                    const [h, m] = rt.time.split(":").map(Number);
                    scheduledFor.setHours(h, m, 0, 0);
                  }
                  return {
                    scheduledFor,
                    metadata: rt,
                  };
                }
              );

              // If there are cross-posting teams, create all retweets in one batch operation
              if (
                metadata?.crossPostingSettings?.enabled &&
                metadata.crossPostingSettings.selectedTeams
              ) {
                const crossTeamIds = metadata.crossPostingSettings.selectedTeams
                  .filter((team) => team.id !== draft.teamId) // Filter out main team
                  .map((team) => team.id);
                const allTeams = [draft.teamId!, ...crossTeamIds];
                const retweetData = allTeams.map((teamId) => ({
                  draftId: draft.id,
                  teamId: teamId,
                  createdAtRef: draft.createdAt,
                  retweets: retweetInputs,
                }));

                await retweetsServiceInstance.createBatchRetweetsForMultipleTeams(
                  retweetData
                );
              } else {
                // Create retweets for main team only using batch method
                const retweetData = [
                  {
                    draftId: draft.id,
                    teamId: draft.teamId!,
                    createdAtRef: draft.createdAt,
                    retweets: retweetInputs,
                  },
                ];

                await retweetsServiceInstance.createBatchRetweetsForMultipleTeams(
                  retweetData
                );
              }
            }

            // Add main team post to allTeamPosts for cross-posting
            allTeamPosts.push({
              id: `${draft.id}_${draft.teamId}`,
              draftId: draft.id,
              teamId: draft.teamId!,
              createdAt: draft.createdAt,
              scheduledFor: draft.scheduledFor,
            });
          }
        }

        // 3. Handle cross-posting if enabled
        if (
          metadata?.crossPostingSettings?.enabled &&
          metadata.crossPostingSettings.selectedTeams
        ) {
          const crossTeamIds = metadata.crossPostingSettings.selectedTeams
            .filter((team) => team.id !== draft.teamId) // Filter out main team
            .map((team) => team.id);

          // Create draft_team_posts for cross-posting teams using createMany
          const teamPostDataArray = crossTeamIds.map((teamId) => ({
            draftId: draft.id,
            teamId: teamId,
            status: "scheduled" as any,
            metadata: {}, // Strip out metadata for cross-posts
            createdAt: draft.createdAt,
            updatedAt: new Date(),
            ...(draft.scheduledFor && {
              scheduledFor: new Date(draft.scheduledFor),
            }),
          }));

          // Batch create all draft_team_posts
          await this.prisma.draft_team_posts.createMany({
            data: teamPostDataArray,
          });

          // Create staggered posts and auto retweets for all cross-post teams in parallel
          if (metadata?.staggerSettings?.enabled) {
            let posts: ContentPost[] = [];
            try {
              const content = draft.content as ContentProvider;
              const postingSocialAccount =
                draft.team?.owner || draft.socialAccount;
              const provider =
                postingSocialAccount.provider as keyof ContentProvider;
              posts = content[provider] || [];
              if (!Array.isArray(posts)) {
                posts = [posts];
              }
            } catch (error) {
              throw new Error(
                `Invalid draft content format for draft ${draft.id}`
              );
            }

            if (posts.length > 1) {
              const staggerSettings = metadata.staggerSettings;
              const firstPostTime = new Date();

              // Create staggered schedules for all teams in a single batch operation
              const schedules = crossTeamIds.map((teamId) => ({
                teamDraftDraftId: draft.id,
                teamDraftTeamId: teamId,
                teamDraftCreatedAt: draft.createdAt,
                firstPostTime,
                staggerSettings,
                posts,
                includeFirstPost: !metadata.staggerSettings?.startImmediately,
              }));

              await this.staggeredPostService.createBatchStaggeredSchedules(
                schedules
              );
            }

            // Create auto retweets for all cross-posting teams in a single batch operation
            if (metadata?.autoRTSettings?.enabled) {
              const { PrismaRetweetsService } = await import(
                "./retweets_service"
              );
              const retweetsServiceInstance = new PrismaRetweetsService(
                this.prisma
              );

              const baseTime = draft.scheduledFor || new Date();
              const retweetInputs = metadata.autoRTSettings.retweets.map(
                (rt) => {
                  let scheduledFor = new Date(baseTime);
                  if (rt.type === "hours" && rt.value) {
                    scheduledFor = new Date(
                      baseTime.getTime() + rt.value * 60 * 60 * 1000
                    );
                  } else if (
                    rt.type === "days-hours" &&
                    rt.days !== undefined &&
                    rt.hours !== undefined
                  ) {
                    scheduledFor = new Date(
                      baseTime.getTime() +
                        (rt.days * 24 + rt.hours) * 60 * 60 * 1000
                    );
                  } else if (
                    rt.type === "days-time" &&
                    rt.days !== undefined &&
                    rt.time
                  ) {
                    scheduledFor = new Date(
                      baseTime.getTime() + rt.days * 24 * 60 * 60 * 1000
                    );
                    const [h, m] = rt.time.split(":").map(Number);
                    scheduledFor.setHours(h, m, 0, 0);
                  }
                  return {
                    scheduledFor,
                    metadata: rt,
                  };
                }
              );

              // Create retweets for all cross-posting teams in a single batch operation
              const retweetData = crossTeamIds.map((teamId) => ({
                draftId: draft.id,
                teamId: teamId,
                createdAtRef: draft.createdAt,
                retweets: retweetInputs,
              }));

              await retweetsServiceInstance.createBatchRetweetsForMultipleTeams(
                retweetData
              );
            }

            // Add cross-post teams to allTeamPosts
            allTeamPosts.push(
              ...crossTeamIds.map((teamId) => ({
                id: `${draft.id}_${teamId}`,
                draftId: draft.id,
                teamId: teamId,
                createdAt: draft.createdAt,
                scheduledFor: draft.scheduledFor,
              }))
            );
          }
        }

        // Update draft as published
        const platformPostIds =
          metadata?.staggerSettings?.startImmediately && firstPostPlatformId
            ? [firstPostPlatformId]
            : [];
        await this.scheduledPostsService.updateDraftAfterPublishing(
          draft.id,
          draft.teamId!,
          draft.createdAt,
          true,
          platformPostIds
        );

        results.successful++;
        results.results.push({
          draftId: draft.id,
          success: true,
          platformPostIds,
        });

        // Rate limiting delay
        await this.delay(this.config.rateLimitDelayMs);
      } catch (error) {
        console.error(`Failed to publish draft ${draft.id}:`, error);

        // Update draft with error
        await this.scheduledPostsService.updateDraftAfterPublishing(
          draft.id,
          draft.teamId!,
          draft.createdAt,
          false,
          undefined,
          error instanceof Error ? error.message : "Unknown error"
        );

        results.failed++;
        results.results.push({
          draftId: draft.id,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return results;
  }

  /**
   * Process staggered posts (individual posts in threads)
   */
  private async processStaggeredPosts(
    staggeredPosts: StaggeredPostWithDraft[]
  ): Promise<{
    processed: number;
    successful: number;
    failed: number;
    results: Array<{
      postId: string;
      draftId: string;
      postIndex: number;
      success: boolean;
      error?: string;
      platformPostId?: string;
    }>;
  }> {
    const results = {
      processed: 0,
      successful: 0,
      failed: 0,
      results: [] as Array<{
        postId: string;
        draftId: string;
        postIndex: number;
        success: boolean;
        error?: string;
        platformPostId?: string;
      }>,
    };

    for (const staggeredPost of staggeredPosts) {
      results.processed++;

      try {
        // Mark as publishing
        await this.staggeredPostService.updateStaggeredPostStatus(
          staggeredPost.id,
          "publishing"
        );

        // Get the post content from the draft_team_post's draft
        let postContent: string | undefined;
        try {
          const draftContent = staggeredPost.draft_team_post.draft
            .content as any;
          let posts: any[] = [];

          if (typeof draftContent === "string") {
            const parsed = JSON.parse(draftContent);
            posts = parsed.posts?.twitter || parsed.posts || parsed;
          } else {
            posts =
              draftContent.posts?.twitter || draftContent.posts || draftContent;
          }

          if (!Array.isArray(posts)) {
            posts = [posts];
          }

          const post = posts[staggeredPost.postIndex];
          postContent = post?.content;
        } catch (error) {
          throw new Error(
            `Invalid draft content format for draft ${staggeredPost.teamDraftDraftId}`
          );
        }

        if (!postContent) {
          throw new Error(
            `No content found for post index ${staggeredPost.postIndex}`
          );
        }

        // Get previous post ID for reply chaining
        const replyToPostId = await this.staggeredPostService.getPreviousPostId(
          staggeredPost.teamDraftDraftId,
          staggeredPost.teamDraftTeamId,
          staggeredPost.teamDraftCreatedAt,
          staggeredPost.postIndex
        );

        // Get the appropriate social account for posting
        const postingSocialAccount =
          StaggeredPostService.getPostingSocialAccount(staggeredPost);

        // Publish the individual post
        const response = await publishSinglePost(
          postContent,
          postingSocialAccount,
          replyToPostId || undefined
        );

        // Update staggered post with success
        await this.staggeredPostService.updateStaggeredPostStatus(
          staggeredPost.id,
          "published",
          {
            publishedAt: new Date(),
            platformPostId: response.data.id,
            replyToPostId: replyToPostId || undefined,
          }
        );

        results.successful++;
        results.results.push({
          postId: staggeredPost.id,
          draftId: staggeredPost.teamDraftDraftId,
          postIndex: staggeredPost.postIndex,
          success: true,
          platformPostId: response.data.id,
        });

        // Rate limiting delay
        await this.delay(this.config.rateLimitDelayMs);
      } catch (error) {
        console.error(
          `Failed to publish staggered post ${staggeredPost.id}:`,
          error
        );

        // Update staggered post with failure
        await this.staggeredPostService.updateStaggeredPostStatus(
          staggeredPost.id,
          "failed",
          {
            error: error instanceof Error ? error.message : "Unknown error",
            retryCount: (staggeredPost.retryCount || 0) + 1,
          }
        );

        results.failed++;
        results.results.push({
          postId: staggeredPost.id,
          draftId: staggeredPost.teamDraftDraftId,
          postIndex: staggeredPost.postIndex,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return results;
  }

  /**
   * Publish a thread as connected posts
   */
  private async publishThread(
    posts: any[],
    socialAccount: { id: string; accessToken: string; provider: string }
  ): Promise<any[]> {
    const results = [];
    let replyToId: string | undefined;

    for (let i = 0; i < posts.length; i++) {
      const response = await publishSinglePost(
        posts[i].content,
        socialAccount,
        replyToId
      );

      results.push(response);
      replyToId = response.data.id;

      // Small delay between posts in a thread
      if (i < posts.length - 1) {
        await this.delay(500);
      }
    }

    return results;
  }

  /**
   * Get comprehensive scheduling statistics
   */
  async getSchedulingStatistics(
    fromDate?: Date,
    toDate?: Date
  ): Promise<{
    regularDrafts: {
      totalScheduled: number;
      published: number;
      failed: number;
      pending: number;
      overdue: number;
    };
    staggeredPosts: {
      totalScheduled: number;
      published: number;
      failed: number;
      pending: number;
      overdue: number;
    };
    overall: {
      totalScheduled: number;
      published: number;
      failed: number;
      pending: number;
      overdue: number;
      successRate: number;
    };
  }> {
    const [regularStats, staggeredStats] = await Promise.all([
      this.scheduledPostsService.getSchedulingStats(fromDate, toDate),
      this.getStaggeredPostStats(fromDate, toDate),
    ]);

    const overall = {
      totalScheduled:
        regularStats.totalScheduled + staggeredStats.totalScheduled,
      published: regularStats.published + staggeredStats.published,
      failed: regularStats.failed + staggeredStats.failed,
      pending: regularStats.pending + staggeredStats.pending,
      overdue: regularStats.overdue + staggeredStats.overdue,
      successRate: 0,
    };

    overall.successRate =
      overall.totalScheduled > 0
        ? (overall.published / overall.totalScheduled) * 100
        : 0;

    return {
      regularDrafts: regularStats,
      staggeredPosts: staggeredStats,
      overall,
    };
  }

  /**
   * Get staggered post statistics
   */
  private async getStaggeredPostStats(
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

    const [totalScheduled, published, pending, failed] = await Promise.all([
      this.prisma.staggered_posts.count({
        where: {
          ...baseWhere,
          status: { in: ["scheduled", "published", "failed"] },
        },
      }),
      this.prisma.staggered_posts.count({
        where: {
          ...baseWhere,
          status: "published",
        },
      }),
      this.prisma.staggered_posts.count({
        where: {
          ...baseWhere,
          status: "scheduled",
        },
      }),
      this.prisma.staggered_posts.count({
        where: {
          ...baseWhere,
          status: "failed",
        },
      }),
    ]);

    // Get overdue staggered posts
    const overdueTime = new Date();
    overdueTime.setMinutes(overdueTime.getMinutes() - 15);

    const overdue = await this.prisma.staggered_posts.count({
      where: {
        status: "scheduled",
        scheduledFor: { lte: overdueTime },
      },
    });

    return {
      totalScheduled,
      published,
      failed,
      pending,
      overdue,
    };
  }

  /**
   * Health check for the scheduling system
   */
  async healthCheck(): Promise<{
    status: "healthy" | "warning" | "critical";
    checks: {
      name: string;
      status: "pass" | "fail" | "warn";
      message?: string;
      value?: number;
    }[];
  }> {
    const checks = [];
    let overallStatus: "healthy" | "warning" | "critical" = "healthy";

    try {
      // Check for overdue drafts
      const overdueDrafts =
        await this.scheduledPostsService.getOverdueDrafts(30);
      checks.push({
        name: "overdue_drafts",
        status:
          overdueDrafts.length > 10
            ? ("fail" as const)
            : overdueDrafts.length > 5
              ? ("warn" as const)
              : ("pass" as const),
        message: `${overdueDrafts.length} drafts overdue by more than 30 minutes`,
        value: overdueDrafts.length,
      });

      if (overdueDrafts.length > 10) overallStatus = "critical";
      else if (overdueDrafts.length > 5) overallStatus = "warning";

      // Check for drafts with publish errors
      const errorDrafts =
        await this.scheduledPostsService.getDraftsWithErrors(10);
      checks.push({
        name: "error_drafts",
        status:
          errorDrafts.length > 5
            ? ("fail" as const)
            : errorDrafts.length > 2
              ? ("warn" as const)
              : ("pass" as const),
        message: `${errorDrafts.length} drafts with recent publish errors`,
        value: errorDrafts.length,
      });

      if (errorDrafts.length > 5) overallStatus = "critical";
      else if (errorDrafts.length > 2 && overallStatus === "healthy")
        overallStatus = "warning";

      // Check database connectivity
      await this.prisma.drafts.count({ take: 1 });
      checks.push({
        name: "database_connectivity",
        status: "pass" as const,
        message: "Database connection successful",
      });
    } catch (error) {
      checks.push({
        name: "database_connectivity",
        status: "fail" as const,
        message: `Database connection failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      });
      overallStatus = "critical";
    }

    return {
      status: overallStatus,
      checks,
    };
  }

  /**
   * Utility method for delays
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Update scheduling configuration
   */
  updateConfig(newConfig: Partial<SchedulingConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): SchedulingConfig {
    return { ...this.config };
  }
}

// Create singleton instance
export const masterSchedulingService = new MasterSchedulingService(
  new PrismaClient()
);
