import { PrismaClient, Prisma } from "@prisma/client";
import { PaginatedResponse, PaginationOptions } from "./common";

// Filters matching FilterBar.tsx
export interface EngagementMetricsFilters {
  platform?: string;
  socialAccount?: string;
  team?: string;
  scope?: "all" | "campaign" | "auctions";
  campaign?: string;
  slotId?: string; // <-- renamed from auction
  timeRange?: string; // e.g., '7days', '1month', etc.
  grouping?: string; // e.g., 'daily', 'weekly', etc.
}

export interface EngagementMetricsWithPublishedContent {
  draft_team_post: any; // Partial draft_team_post info (id, status, publishedAt, etc.)
  draft: any; // Partial draft info (id, content, etc.)
  metrics: any; // engagement_metrics row
}

export class PrismaEngagementMetricsService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Main method: get paginated engagement metrics with filters
  async getPaginatedEngagementMetrics(
    filters: EngagementMetricsFilters,
    options: PaginationOptions = {}
  ): Promise<PaginatedResponse<EngagementMetricsWithPublishedContent>> {
    const page = options.page || 1;
    const limit = Math.min(options.limit || 10, 100);
    const skip = (page - 1) * limit;
    const orderBy = options.orderBy || "fetchedAt";
    const orderDirection = options.orderDirection || "desc";

    // Build where clause for engagement_metrics
    const where: Prisma.engagement_metricsWhereInput =
      await this.buildWhereClause(filters);

    // Query engagement_metrics with joined draft_team_post and draft info
    const [metrics, total] = await Promise.all([
      this.prisma.engagement_metrics.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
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
      }),
      this.prisma.engagement_metrics.count({ where }),
    ]);

    const data: EngagementMetricsWithPublishedContent[] = metrics.map((m) => ({
      draft_team_post: m.draft_team_post,
      draft: m.draft_team_post?.draft,
      metrics: m,
    }));

    const totalPages = Math.ceil(total / limit);

    return {
      data,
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

  // Build where clause for engagement_metrics based on filters
  private async buildWhereClause(
    filters: EngagementMetricsFilters
  ): Promise<Prisma.engagement_metricsWhereInput> {
    const where: Prisma.engagement_metricsWhereInput = {};

    // Build draft_team_post where clause
    const draftTeamPostWhere: Prisma.draft_team_postsWhereInput = {};

    // Team filter (direct on draft_team_posts)
    if (filters.team) {
      draftTeamPostWhere.teamId = filters.team;
    }

    // Build draft where clause for nested filtering
    const draftWhere: Prisma.draftsWhereInput = {};

    // Platform/socialAccount filters (via joined draft)
    if (filters.socialAccount) {
      draftWhere.socialAccountId = filters.socialAccount;
    }
    if (filters.campaign) {
      draftWhere.campaignId = filters.campaign;
    }
    if (filters.slotId) {
      draftWhere.slotId = filters.slotId;
    }

    // Scope filter ("campaign" or "auctions")
    if (filters.scope === "campaign") {
      draftWhere.campaignId = { not: null };
    } else if (filters.scope === "auctions") {
      draftWhere.slotId = { not: null };
    }

    // Attach draft filter to draft_team_post
    if (Object.keys(draftWhere).length > 0) {
      draftTeamPostWhere.draft = draftWhere;
    }

    // Only include published content
    draftTeamPostWhere.status = "published";

    // Attach draft_team_post filter
    where.draft_team_post = draftTeamPostWhere;

    // Time range filter (on fetchedAt or draft_team_post.publishedAt)
    if (filters.timeRange) {
      const now = new Date();
      let from: Date | undefined;
      switch (filters.timeRange) {
        case "7days":
          from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case "14days":
          from = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
          break;
        case "1month":
          from = new Date(now.setMonth(now.getMonth() - 1));
          break;
        case "3months":
          from = new Date(now.setMonth(now.getMonth() - 3));
          break;
        case "6months":
          from = new Date(now.setMonth(now.getMonth() - 6));
          break;
        case "1year":
          from = new Date(now.setFullYear(now.getFullYear() - 1));
          break;
      }
      if (from) {
        where.fetchedAt = { gte: from };
      }
    }

    return where;
  }

  // Get engagement metrics for a specific published post
  async getEngagementMetricsForPost(draftId: string, teamId: string) {
    return this.prisma.engagement_metrics.findMany({
      where: {
        draftId,
        teamId,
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

  // Get engagement metrics for a team
  async getTeamEngagementMetrics(teamId: string, timeRange?: string) {
    const where: Prisma.engagement_metricsWhereInput = {
      teamId,
    };

    if (timeRange) {
      const now = new Date();
      let from: Date | undefined;
      switch (timeRange) {
        case "7days":
          from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case "14days":
          from = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
          break;
        case "1month":
          from = new Date(now.setMonth(now.getMonth() - 1));
          break;
        case "3months":
          from = new Date(now.setMonth(now.getMonth() - 3));
          break;
        case "6months":
          from = new Date(now.setMonth(now.getMonth() - 6));
          break;
        case "1year":
          from = new Date(now.setFullYear(now.getFullYear() - 1));
          break;
      }
      if (from) {
        where.fetchedAt = { gte: from };
      }
    }

    return this.prisma.engagement_metrics.findMany({
      where,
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

  // Get engagement metrics for a social account
  async getSocialAccountEngagementMetrics(
    socialAccountId: string,
    timeRange?: string
  ) {
    const where: Prisma.engagement_metricsWhereInput = {
      draft_team_post: {
        draft: {
          socialAccountId,
        },
        status: "published",
      },
    };

    if (timeRange) {
      const now = new Date();
      let from: Date | undefined;
      switch (timeRange) {
        case "7days":
          from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case "14days":
          from = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
          break;
        case "1month":
          from = new Date(now.setMonth(now.getMonth() - 1));
          break;
        case "3months":
          from = new Date(now.setMonth(now.getMonth() - 3));
          break;
        case "6months":
          from = new Date(now.setMonth(now.getMonth() - 6));
          break;
        case "1year":
          from = new Date(now.setFullYear(now.getFullYear() - 1));
          break;
      }
      if (from) {
        where.fetchedAt = { gte: from };
      }
    }

    return this.prisma.engagement_metrics.findMany({
      where,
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
}

// Helper function to create the service
export function createEngagementMetricsService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaEngagementMetricsService(client);
}
