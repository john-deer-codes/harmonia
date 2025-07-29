// New file: /lib/db/services/published_content.ts
import { PrismaClient } from "@prisma/client";
import { nanoid } from "nanoid";
import {
  PlatformPostId,
  PublishError,
  PublishingMetadata,
  PublishingResult,
  PublishingOptions,
  createPlatformPostId,
  createPublishError,
  createPublishingMetadata,
  createPublishingResult,
  createThreadPartPostId,
  createThreadPartError,
  createThreadMetadata,
  createThreadPublishingResult,
} from "../../../types/publishing";

export class PrismaPublishedContentService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Upsert draft_team_posts record for cross-posting scenarios
  async upsertDraftTeamPost(
    draftId: string,
    teamId: string,
    data: {
      status?:
        | "draft"
        | "pending_approval"
        | "approved"
        | "rejected"
        | "scheduled"
        | "published"
        | "published_failed"
        | "deleted";
      requiresApproval?: boolean;
      metadata?: any;
      scheduledFor?: Date | null;
      scheduledAt?: Date | null;
      publishedAt?: Date | null;
      platformPostIds?: PlatformPostId[];
      publishError?: PublishError[];
    } = {}
  ) {
    const updateData: any = {};
    const createData: any = {
      draftId,
      teamId,
      status: data.status || "draft",
      requiresApproval: data.requiresApproval || false,
      metadata: data.metadata || {},
      scheduledFor: data.scheduledFor || null,
      scheduledAt: data.scheduledAt || null,
      publishedAt: data.publishedAt || null,
    };

    // Handle JSON fields properly
    if (data.platformPostIds !== undefined) {
      const serializedPostIds = JSON.parse(
        JSON.stringify(data.platformPostIds)
      );
      updateData.platformPostIds = serializedPostIds;
      createData.platformPostIds = serializedPostIds;
    }

    if (data.publishError !== undefined) {
      const serializedErrors = JSON.parse(JSON.stringify(data.publishError));
      updateData.publishError = serializedErrors;
      createData.publishError = serializedErrors;
    }

    // Add other fields to update
    if (data.status !== undefined) updateData.status = data.status;
    if (data.requiresApproval !== undefined)
      updateData.requiresApproval = data.requiresApproval;
    if (data.metadata !== undefined) updateData.metadata = data.metadata;
    if (data.scheduledFor !== undefined)
      updateData.scheduledFor = data.scheduledFor;
    if (data.scheduledAt !== undefined)
      updateData.scheduledAt = data.scheduledAt;
    if (data.publishedAt !== undefined)
      updateData.publishedAt = data.publishedAt;
    updateData.updatedAt = new Date();

    return this.prisma.draft_team_posts.upsert({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      update: updateData,
      create: createData,
    });
  }

  // Mark content as published with upsert support
  async markAsPublished(
    draftId: string,
    teamId: string,
    platformPostIds: PlatformPostId[],
    publishedAt: Date = new Date(),
    metadata?: PublishingMetadata
  ) {
    return this.upsertDraftTeamPost(draftId, teamId, {
      status: "published",
      publishedAt,
      platformPostIds,
      publishError: undefined, // Clear any previous errors
      metadata: metadata
        ? { ...metadata, lastPublishedAt: publishedAt }
        : undefined,
    });
  }

  // Mark content as published with error (with upsert support)
  async markAsPublishedWithError(
    draftId: string,
    teamId: string,
    error: PublishError,
    platformPostIds?: PlatformPostId[]
  ) {
    return this.upsertDraftTeamPost(draftId, teamId, {
      status: "published_failed",
      publishError: [error],
      platformPostIds: platformPostIds || undefined,
    });
  }

  // Add error to existing publish errors (with upsert support)
  async addPublishError(draftId: string, teamId: string, error: PublishError) {
    const existing = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      select: {
        publishError: true,
      },
    });

    const existingErrors: PublishError[] = existing?.publishError
      ? JSON.parse(JSON.stringify(existing.publishError))
      : [];
    const updatedErrors = [...existingErrors, error];

    return this.upsertDraftTeamPost(draftId, teamId, {
      publishError: updatedErrors,
    });
  }

  // Update platform post IDs (for multi-platform publishing) with upsert support
  async updatePlatformPostIds(
    draftId: string,
    teamId: string,
    platformPostIds: PlatformPostId[]
  ) {
    return this.upsertDraftTeamPost(draftId, teamId, {
      platformPostIds,
    });
  }

  // Update a specific part of a thread (with upsert support)
  async updateThreadPart(
    draftId: string,
    teamId: string,
    partIndex: number,
    platformPostIds: PlatformPostId[],
    status: "published" | "failed" | "pending" = "published"
  ) {
    const existing = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      select: {
        platformPostIds: true,
        metadata: true,
      },
    });

    const existingPostIds: PlatformPostId[] = existing?.platformPostIds
      ? JSON.parse(JSON.stringify(existing.platformPostIds))
      : [];

    const existingMetadata: PublishingMetadata = existing?.metadata
      ? JSON.parse(JSON.stringify(existing.metadata))
      : { totalPlatforms: 0, successfulPlatforms: 0, failedPlatforms: 0 };

    // Update the specific part
    existingPostIds[partIndex] = {
      ...existingPostIds[partIndex],
      ...platformPostIds[0], // Assuming one platform per part for now
      partIndex,
    };

    // Update metadata
    const updatedMetadata = {
      ...existingMetadata,
      totalParts: Math.max(existingMetadata.totalParts || 0, partIndex + 1),
      publishedParts:
        status === "published"
          ? (existingMetadata.publishedParts || 0) + 1
          : existingMetadata.publishedParts || 0,
      failedParts:
        status === "failed"
          ? (existingMetadata.failedParts || 0) + 1
          : existingMetadata.failedParts || 0,
      lastPartUpdatedAt: new Date(),
    };

    return this.upsertDraftTeamPost(draftId, teamId, {
      platformPostIds: existingPostIds,
      metadata: updatedMetadata,
    });
  }

  // Add a new part to an existing thread (with upsert support)
  async addThreadPart(
    draftId: string,
    teamId: string,
    platformPostIds: PlatformPostId[]
  ) {
    const existing = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      select: {
        platformPostIds: true,
        metadata: true,
      },
    });

    const existingPostIds: PlatformPostId[] = existing?.platformPostIds
      ? JSON.parse(JSON.stringify(existing.platformPostIds))
      : [];

    const existingMetadata: PublishingMetadata = existing?.metadata
      ? JSON.parse(JSON.stringify(existing.metadata))
      : { totalPlatforms: 0, successfulPlatforms: 0, failedPlatforms: 0 };

    // Add new parts with part index
    const newParts = platformPostIds.map((postId, index) => ({
      ...postId,
      partIndex: existingPostIds.length + index,
    }));

    const updatedPostIds = [...existingPostIds, ...newParts];

    // Update metadata
    const updatedMetadata = {
      ...existingMetadata,
      totalParts: updatedPostIds.length,
      publishedParts: (existingMetadata.publishedParts || 0) + newParts.length,
      lastPartAddedAt: new Date(),
    };

    return this.upsertDraftTeamPost(draftId, teamId, {
      platformPostIds: updatedPostIds,
      metadata: updatedMetadata,
    });
  }

  // Get thread parts for a published post
  async getThreadParts(
    draftId: string,
    teamId: string
  ): Promise<PlatformPostId[]> {
    const result = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      select: {
        platformPostIds: true,
      },
    });

    if (!result?.platformPostIds) return [];

    try {
      const postIds = JSON.parse(
        JSON.stringify(result.platformPostIds)
      ) as PlatformPostId[];
      // Sort by part index if available
      return postIds.sort((a, b) => (a.partIndex || 0) - (b.partIndex || 0));
    } catch {
      return [];
    }
  }

  // Get thread publishing status
  async getThreadPublishingStatus(draftId: string, teamId: string) {
    const result = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      select: {
        metadata: true,
        status: true,
        publishedAt: true,
      },
    });

    if (!result) return null;

    const metadata: PublishingMetadata = result.metadata
      ? JSON.parse(JSON.stringify(result.metadata))
      : { totalPlatforms: 0, successfulPlatforms: 0, failedPlatforms: 0 };

    return {
      status: result.status,
      publishedAt: result.publishedAt,
      totalParts: metadata.totalParts || 0,
      publishedParts: metadata.publishedParts || 0,
      failedParts: metadata.failedParts || 0,
      isComplete:
        metadata.totalParts && metadata.publishedParts
          ? metadata.publishedParts === metadata.totalParts
          : false,
    };
  }

  // Mark thread as completely published (with upsert support)
  async markThreadAsPublished(
    draftId: string,
    teamId: string,
    totalParts: number,
    publishedAt: Date = new Date()
  ) {
    const existing = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      select: {
        metadata: true,
      },
    });

    const existingMetadata: PublishingMetadata = existing?.metadata
      ? JSON.parse(JSON.stringify(existing.metadata))
      : { totalPlatforms: 0, successfulPlatforms: 0, failedPlatforms: 0 };

    const updatedMetadata = {
      ...existingMetadata,
      totalParts,
      publishedParts: totalParts,
      failedParts: 0,
      isComplete: true,
      completedAt: publishedAt,
    };

    return this.upsertDraftTeamPost(draftId, teamId, {
      status: "published",
      publishedAt,
      metadata: updatedMetadata,
    });
  }

  // Update thread part with error (with upsert support)
  async updateThreadPartWithError(
    draftId: string,
    teamId: string,
    partIndex: number,
    error: PublishError
  ) {
    const existing = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      select: {
        publishError: true,
        metadata: true,
      },
    });

    const existingErrors: PublishError[] = existing?.publishError
      ? JSON.parse(JSON.stringify(existing.publishError))
      : [];

    const existingMetadata: PublishingMetadata = existing?.metadata
      ? JSON.parse(JSON.stringify(existing.metadata))
      : { totalPlatforms: 0, successfulPlatforms: 0, failedPlatforms: 0 };

    // Add error with part context
    const partError: PublishError = {
      ...error,
      partIndex,
      errorType: "thread_part_error" as const,
    };

    const updatedErrors = [...existingErrors, partError];

    // Update metadata
    const updatedMetadata = {
      ...existingMetadata,
      failedParts: (existingMetadata.failedParts || 0) + 1,
      lastErrorAt: new Date(),
    };

    return this.upsertDraftTeamPost(draftId, teamId, {
      publishError: updatedErrors,
      metadata: updatedMetadata,
    });
  }

  // Get incomplete threads (threads with failed parts)
  async getIncompleteThreads(teamId: string, limit = 20) {
    return this.prisma.draft_team_posts.findMany({
      where: {
        teamId,
        status: "published",
        metadata: {
          path: ["isComplete"],
          equals: false,
        },
      },
      include: {
        draft: {
          include: {
            socialAccount: true,
          },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
      take: limit,
    });
  }

  // Retry failed thread parts (with upsert support)
  async retryFailedThreadParts(draftId: string, teamId: string) {
    const errors = await this.getPublishErrors(draftId, teamId);
    const failedParts = errors.filter((error) => error.partIndex !== undefined);

    if (failedParts.length === 0) {
      return { retriedParts: 0, message: "No failed parts to retry" };
    }

    // Clear errors for failed parts
    const remainingErrors = errors.filter(
      (error) => error.partIndex === undefined
    );

    const existing = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      select: {
        metadata: true,
      },
    });

    const existingMetadata: PublishingMetadata = existing?.metadata
      ? JSON.parse(JSON.stringify(existing.metadata))
      : { totalPlatforms: 0, successfulPlatforms: 0, failedPlatforms: 0 };

    const updatedMetadata = {
      ...existingMetadata,
      retryAttempts: (existingMetadata.retryAttempts || 0) + 1,
    };

    await this.upsertDraftTeamPost(draftId, teamId, {
      publishError: remainingErrors,
      metadata: updatedMetadata,
    });

    return {
      retriedParts: failedParts.length,
      failedParts: failedParts.map((e) => e.partIndex),
      message: `Retrying ${failedParts.length} failed parts`,
    };
  }

  // Get platform post IDs for a published post
  async getPlatformPostIds(
    draftId: string,
    teamId: string
  ): Promise<PlatformPostId[]> {
    const result = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      select: {
        platformPostIds: true,
      },
    });

    if (!result?.platformPostIds) return [];

    try {
      return JSON.parse(
        JSON.stringify(result.platformPostIds)
      ) as PlatformPostId[];
    } catch {
      return [];
    }
  }

  // Get publish errors for a post
  async getPublishErrors(
    draftId: string,
    teamId: string
  ): Promise<PublishError[]> {
    const result = await this.prisma.draft_team_posts.findUnique({
      where: {
        draftId_teamId: {
          draftId,
          teamId,
        },
      },
      select: {
        publishError: true,
      },
    });

    if (!result?.publishError) return [];

    try {
      return JSON.parse(JSON.stringify(result.publishError)) as PublishError[];
    } catch {
      return [];
    }
  }

  // Get published posts with their engagement metrics
  async getPublishedPostsWithMetrics(teamId: string, limit = 50) {
    return this.prisma.draft_team_posts.findMany({
      where: {
        teamId,
        status: "published",
        publishedAt: {
          not: null,
        },
      },
      include: {
        engagement_metrics: {
          orderBy: {
            fetchedAt: "desc",
          },
          take: 1, // Get latest metrics
        },
        draft: {
          include: {
            socialAccount: true,
          },
        },
      },
      orderBy: {
        publishedAt: "desc",
      },
      take: limit,
    });
  }

  // Get engagement metrics for a published post
  async getEngagementMetrics(draftId: string, teamId: string) {
    return this.prisma.engagement_metrics.findMany({
      where: {
        draftId,
        teamId,
      },
      orderBy: {
        fetchedAt: "desc",
      },
    });
  }

  // Create or update engagement metrics for a published post
  async upsertEngagementMetrics(
    draftId: string,
    teamId: string,
    metricsData: any,
    totalEngagement: number,
    engagementRate?: number
  ) {
    return this.prisma.engagement_metrics.upsert({
      where: {
        id: `${draftId}-${teamId}-${new Date().toISOString().split("T")[0]}`, // Daily metrics
      },
      update: {
        metricsData,
        totalEngagement,
        engagementRate,
        fetchedAt: new Date(),
      },
      create: {
        draftId,
        teamId,
        metricsData,
        totalEngagement,
        engagementRate,
        fetchedAt: new Date(),
      },
    });
  }

  // Get engagement analytics for a team
  async getTeamEngagementAnalytics(
    teamId: string,
    startDate: Date,
    endDate: Date
  ) {
    return this.prisma.engagement_metrics.findMany({
      where: {
        teamId,
        fetchedAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        draft_team_post: {
          include: {
            draft: {
              include: {
                socialAccount: true,
              },
            },
          },
        },
      },
      orderBy: {
        fetchedAt: "desc",
      },
    });
  }

  // Get publishing statistics for a team
  async getPublishingStats(teamId: string, startDate: Date, endDate: Date) {
    const stats = await this.prisma.draft_team_posts.groupBy({
      by: ["status"],
      where: {
        teamId,
        publishedAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      _count: {
        status: true,
      },
    });

    return stats.reduce(
      (acc, stat) => {
        acc[stat.status] = stat._count.status;
        return acc;
      },
      {} as Record<string, number>
    );
  }

  // Get failed publishes for debugging
  async getFailedPublishes(teamId: string, limit = 20) {
    return this.prisma.draft_team_posts.findMany({
      where: {
        teamId,
        status: "published_failed",
        publishError: {
          not: undefined,
        },
      },
      include: {
        draft: {
          include: {
            socialAccount: true,
          },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
      take: limit,
    });
  }

  // Cross-posting helper: Create draft_team_posts for multiple teams
  async createCrossPostRecords(
    draftId: string,
    teamIds: string[],
    options: {
      status?: "draft" | "scheduled" | "published";
      requiresApproval?: boolean;
      metadata?: any;
      scheduledFor?: Date | null;
    } = {}
  ) {
    const teamPostDataArray = teamIds.map((teamId) => ({
      draftId,
      teamId,
      status: options.status || "draft",
      requiresApproval: options.requiresApproval || false,
      metadata: options.metadata || {},
      scheduledFor: options.scheduledFor || null,
    }));

    // Use createMany for batch creation, with skipDuplicates to handle existing records
    return this.prisma.draft_team_posts.createMany({
      data: teamPostDataArray,
      skipDuplicates: true, // Skip if record already exists
    });
  }

  // Cross-posting helper: Mark multiple teams as published
  async markMultipleTeamsAsPublished(
    draftId: string,
    teamIds: string[],
    platformPostIds: PlatformPostId[],
    publishedAt: Date = new Date(),
    metadata?: PublishingMetadata
  ) {
    const updatePromises = teamIds.map((teamId) =>
      this.markAsPublished(
        draftId,
        teamId,
        platformPostIds,
        publishedAt,
        metadata
      )
    );

    return Promise.all(updatePromises);
  }

  // Cross-posting helper: Mark multiple teams as published with error
  async markMultipleTeamsAsPublishedWithError(
    draftId: string,
    teamIds: string[],
    error: PublishError,
    platformPostIds?: PlatformPostId[]
  ) {
    const updatePromises = teamIds.map((teamId) =>
      this.markAsPublishedWithError(draftId, teamId, error, platformPostIds)
    );

    return Promise.all(updatePromises);
  }

  // Helper method to create a PlatformPostId
  static createPlatformPostId = createPlatformPostId;

  // Helper method to create a PublishError
  static createPublishError = createPublishError;

  // Helper method to compose URL from post ID and platform
  static composePostUrl(postId: string, platform: string): string {
    switch (platform.toLowerCase()) {
      case "twitter":
        return `https://twitter.com/i/status/${postId}`;
      case "linkedin":
        return `https://www.linkedin.com/posts/${postId}`;
      case "instagram":
        return `https://www.instagram.com/p/${postId}/`;
      case "tiktok":
        return `https://www.tiktok.com/@user/video/${postId}`;
      case "facebook":
        return `https://www.facebook.com/permalink.php?story_fbid=${postId}`;
      default:
        return `https://${platform}.com/post/${postId}`;
    }
  }

  // Helper method to get platform from team (if needed for URL composition)
  static getPlatformFromTeam(team: any): string {
    // This would need to be implemented based on your team structure
    // For now, returning a default
    return team?.platform || "twitter";
  }
}

// Create and export a factory function
export function createPublishedContentService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaPublishedContentService(client);
}
