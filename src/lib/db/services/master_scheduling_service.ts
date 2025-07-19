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
   * Main scheduling method - processes all pending scheduled content
   */
  async processScheduledContent(
    currentTime: Date = new Date()
  ): Promise<SchedulingRunResult> {
    const startTime = Date.now();
    const result: SchedulingRunResult = {
      timestamp: currentTime,
      totalProcessed: 0,
      successful: 0,
      failed: 0,
      regularDrafts: {
        processed: 0,
        successful: 0,
        failed: 0,
        results: [],
      },
      staggeredPosts: {
        processed: 0,
        successful: 0,
        failed: 0,
        results: [],
      },
      performance: {
        durationMs: 0,
        averageProcessingTimeMs: 0,
        rateLimitHits: 0,
      },
    };

    try {
      // Get all pending content to process
      const [pendingDrafts, pendingStaggeredPosts] = await Promise.all([
        this.scheduledPostsService.getPendingScheduledDrafts(
          currentTime,
          this.config.maxDraftsPerRun
        ),
        this.staggeredPostService.getPendingStaggeredPosts(currentTime),
      ]);

      // Process regular drafts first (higher priority for single posts)
      if (pendingDrafts.length > 0) {
        const draftResults = await this.processRegularDrafts(pendingDrafts);
        result.regularDrafts = draftResults;
        result.totalProcessed += draftResults.processed;
        result.successful += draftResults.successful;
        result.failed += draftResults.failed;
      }

      // Process staggered posts (threads)
      if (pendingStaggeredPosts.length > 0) {
        const staggeredResults = await this.processStaggeredPosts(
          pendingStaggeredPosts
        );
        result.staggeredPosts = staggeredResults;
        result.totalProcessed += staggeredResults.processed;
        result.successful += staggeredResults.successful;
        result.failed += staggeredResults.failed;
      }

      // Calculate performance metrics
      const endTime = Date.now();
      result.performance.durationMs = endTime - startTime;
      result.performance.averageProcessingTimeMs =
        result.totalProcessed > 0
          ? result.performance.durationMs / result.totalProcessed
          : 0;
    } catch (error) {
      console.error("Error in master scheduling service:", error);
      throw error;
    }

    return result;
  }

  /**
   * Process regular scheduled drafts (non-staggered)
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
        // Get the appropriate social account for posting
        const postingSocialAccount =
          ScheduledPostsService.getPostingSocialAccount(draft);

        // Determine if this is a thread or single post
        const posts = Array.isArray(draft.content)
          ? draft.content
          : [draft.content];

        let platformPostIds: string[] = [];

        if (posts.length === 1) {
          // Single post
          const response = await publishSinglePost(
            posts[0].content,
            postingSocialAccount
          );
          platformPostIds = [response.data.id];
        } else {
          // Thread - publish as connected posts
          const threadResults = await this.publishThread(
            posts,
            postingSocialAccount
          );
          platformPostIds = threadResults.map((r) => r.data.id);
        }

        // Update draft as published
        await this.scheduledPostsService.updateDraftAfterPublishing(
          draft.id,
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

        // Get the post content
        const postContent = Array.isArray(staggeredPost.draft.content)
          ? staggeredPost.draft.content[staggeredPost.postIndex]?.content
          : staggeredPost.draft.content?.content;

        if (!postContent) {
          throw new Error(
            `No content found for post index ${staggeredPost.postIndex}`
          );
        }

        // Get previous post ID for reply chaining
        const replyToPostId = await this.staggeredPostService.getPreviousPostId(
          staggeredPost.draftId,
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
          draftId: staggeredPost.draftId,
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
            retryCount: staggeredPost.retryCount + 1,
          }
        );

        results.failed++;
        results.results.push({
          postId: staggeredPost.id,
          draftId: staggeredPost.draftId,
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
 