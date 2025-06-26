import { DraftStatus, PrismaClient, Prisma } from "@prisma/client";
import { DraftThread, DraftTweet } from "../schema";
import { notificationService } from "@/lib/db/services";
import { PaginatedResponse, PaginationOptions } from "./common";

// Add type for team member roles
type TeamRole = "admin" | "owner" | "member" | "creator";

// Add type for where conditions
type WhereCondition = {
  userId?: string;
  teamId?: string | { in: string[] } | null;
  AND?: Array<{
    teamId?: { in: string[] };
    userId?: string;
  }>;
};

// export interface ContentFilters {
//   userId?: string;
//   threadId?: string;
//   teamId?: string;
//   status?: DraftStatus | DraftStatus[];
//   slotId?: string;
//   campaignId?: string;
// }

export class PrismaDraftThreadsService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Adapter method to convert Prisma result to DraftThread
  private adaptDraftThread(thread: any): DraftThread {
    return {
      id: thread.id,
      tweetIds: JSON.parse(thread.tweetIds),
      createdAt: thread.createdAt,
      updatedAt: thread.updatedAt,
      status: thread.status,
      tags: thread.tags,
      userId: thread.userId,
      teamId: thread.teamId,
      checklist: thread.checklist
        ? typeof thread.checklist === "string"
          ? JSON.parse(thread.checklist)
          : thread.checklist
        : undefined,
      slotId: thread.slotId || undefined,
      campaignId: thread.campaignId || undefined,
    };
  }

  // Adapter method to convert Prisma tweet to DraftTweet
  private adaptDraftTweet(tweet: any): DraftTweet {
    return {
      id: tweet.id,
      content: tweet.content,
      media: tweet.mediaMetadata,
      createdAt: tweet.createdAt,
      updatedAt: tweet.updatedAt,
      threadId: tweet.threadId || undefined,
      position: tweet.position || undefined,
    };
  }

  // Helper to deeply remove undefined/null from arrays/objects
  private static sanitizeJsonValue(value: any): any {
    if (Array.isArray(value)) {
      return value
        .filter((v) => v !== undefined && v !== null)
        .map(PrismaDraftThreadsService.sanitizeJsonValue);
    } else if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value)
          .filter(([_, v]) => v !== undefined && v !== null)
          .map(([k, v]) => [k, PrismaDraftThreadsService.sanitizeJsonValue(v)])
      );
    }
    return value;
  }

  // Save a draft thread with its tweets
  async saveDraftThread(
    thread: DraftThread,
    tweets: DraftTweet[]
  ): Promise<void> {
    await this.prisma.$transaction(async (prisma) => {
      // Build update/create objects for thread
      const threadUpdate: any = {
        tweetIds: JSON.stringify(thread.tweetIds),
        createdAt: thread.createdAt,
        updatedAt: thread.updatedAt,
        status: thread.status,
        userId: thread.userId,
        teamId: thread.teamId || undefined,
        approvalId: thread.approvalId || undefined,
        approvedAt: thread.approvedAt || undefined,
        rejectedAt: thread.rejectedAt || undefined,
        rejectionReason: thread.rejectionReason || undefined,
        slotId: thread.slotId || undefined,
      };
      if (Array.isArray(thread.tags) && thread.tags.length > 0) {
        threadUpdate.tags = PrismaDraftThreadsService.sanitizeJsonValue(
          thread.tags
        ) as Prisma.JsonValue;
      }
      if (Array.isArray(thread.checklist) && thread.checklist.length > 0) {
        threadUpdate.checklist = PrismaDraftThreadsService.sanitizeJsonValue(
          thread.checklist
        ) as Prisma.JsonValue;
      }

      const threadCreate: any = {
        id: thread.id,
        tweetIds: JSON.stringify(thread.tweetIds),
        createdAt: thread.createdAt,
        updatedAt: thread.updatedAt,
        status: thread.status,
        userId: thread.userId,
        teamId: thread.teamId || undefined,
        approvalId: thread.approvalId || undefined,
        approvedAt: thread.approvedAt || undefined,
        rejectedAt: thread.rejectedAt || undefined,
        rejectionReason: thread.rejectionReason || undefined,
        slotId: thread.slotId || undefined,
      };
      if (Array.isArray(thread.tags) && thread.tags.length > 0) {
        threadCreate.tags = PrismaDraftThreadsService.sanitizeJsonValue(
          thread.tags
        ) as Prisma.JsonValue;
      }
      if (Array.isArray(thread.checklist) && thread.checklist.length > 0) {
        threadCreate.checklist = PrismaDraftThreadsService.sanitizeJsonValue(
          thread.checklist
        ) as Prisma.JsonValue;
      }

      await prisma.draft_threads.upsert({
        where: { id: thread.id },
        update: threadUpdate,
        create: threadCreate,
      });

      for (const tweet of tweets) {
        // Build update/create objects for tweet
        const tweetUpdate: any = {
          content: tweet.content,
          createdAt: tweet.createdAt,
          updatedAt: tweet.updatedAt,
          threadId: thread.id,
          position: tweet.position,
        };
        if (tweet.media && Object.keys(tweet.media).length > 0) {
          tweetUpdate.mediaMetadata =
            PrismaDraftThreadsService.sanitizeJsonValue(
              tweet.media
            ) as Prisma.JsonValue;
        }
        const tweetCreate: any = {
          id: tweet.id,
          content: tweet.content,
          createdAt: tweet.createdAt,
          updatedAt: tweet.updatedAt,
          threadId: thread.id,
          position: tweet.position,
        };
        if (tweet.media && Object.keys(tweet.media).length > 0) {
          tweetCreate.mediaMetadata =
            PrismaDraftThreadsService.sanitizeJsonValue(
              tweet.media
            ) as Prisma.JsonValue;
        }
        await prisma.draft_tweets.upsert({
          where: { id: tweet.id },
          update: tweetUpdate,
          create: tweetCreate,
        });
      }
    });
  }

  // Get a specific draft thread with its tweets
  async getDraftThread(
    id: string,
    userId: string
  ): Promise<{ thread: DraftThread; tweets: DraftTweet[] } | null> {
    // First, find the thread
    const thread = await this.prisma.draft_threads.findUnique({
      where: {
        id: id,
        userId: userId,
      },
    });

    // console.log(" details from the thread in drafts ::", thread);

    if (!thread) return null;

    // Then, find associated tweets
    const tweets = await this.prisma.draft_tweets.findMany({
      where: {
        threadId: id,
      },
      orderBy: {
        position: "asc",
      },
    });

    // console.log(" details from the each tweet in drafts ::");
    // console.dir(tweets, { option: null });

    return {
      thread: this.adaptDraftThread(thread),
      tweets: tweets.map((tweet) => this.adaptDraftTweet(tweet)),
    };
  }

  // Get user's draft threads
  async getUserDraftThreads(
    userId: string
  ): Promise<{ thread: DraftThread; tweets: DraftTweet[] }[]> {
    // Find all threads for the user
    const threads = await this.prisma.draft_threads.findMany({
      where: {
        userId: userId,
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    // For each thread, find its tweets
    const threadsWithTweets = await Promise.all(
      threads.map(async (thread) => {
        const tweets = await this.prisma.draft_tweets.findMany({
          where: {
            threadId: thread.id,
          },
          orderBy: {
            position: "asc",
          },
        });

        return {
          thread: this.adaptDraftThread(thread),
          tweets: tweets.map((tweet) => this.adaptDraftTweet(tweet)),
        };
      })
    );

    return threadsWithTweets;
  }

  async getUserDraftThreadsByTeam(
    userId: string,
    teamId: string
  ): Promise<{ thread: DraftThread; tweets: DraftTweet[] }[]> {
    // Find all threads for the user and specific team
    const threads = await this.prisma.draft_threads.findMany({
      where: {
        userId: userId,
        teamId: teamId,
        // For regular users, only show their own unsubmitted drafts or non-pending ones
        OR: [{ status: { not: "pending_approval" } }],
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    // For each thread, find its tweets
    const threadsWithTweets = await Promise.all(
      threads.map(async (thread) => {
        const tweets = await this.prisma.draft_tweets.findMany({
          where: {
            threadId: thread.id,
          },
          orderBy: {
            position: "asc",
          },
        });

        return {
          thread: this.adaptDraftThread(thread),
          tweets: tweets.map((tweet) => this.adaptDraftTweet(tweet)),
        };
      })
    );

    return threadsWithTweets;
  }

  async getTeamPendingApprovalThreads(
    teamId: string
  ): Promise<{ thread: DraftThread; tweets: DraftTweet[] }[]> {
    // Find all pending approval threads for the team
    const threads = await this.prisma.draft_threads.findMany({
      where: {
        teamId: teamId,
        status: "pending_approval",
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    // For each thread, find its tweets
    const threadsWithTweets = await Promise.all(
      threads.map(async (thread) => {
        const tweets = await this.prisma.draft_tweets.findMany({
          where: {
            threadId: thread.id,
          },
          orderBy: {
            position: "asc",
          },
        });

        return {
          thread: this.adaptDraftThread(thread),
          tweets: tweets.map((tweet) => this.adaptDraftTweet(tweet)),
        };
      })
    );

    return threadsWithTweets;
  }

  async getAllUserSubmittedThreads(
    userId: string
  ): Promise<{ thread: DraftThread; tweets: DraftTweet[] }[]> {
    // Find all threads for the user that have been submitted
    const threads = await this.prisma.draft_threads.findMany({
      where: {
        userId: userId,
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    // For each thread, find its tweets
    const threadsWithTweets = await Promise.all(
      threads.map(async (thread) => {
        const tweets = await this.prisma.draft_tweets.findMany({
          where: {
            threadId: thread.id,
          },
          orderBy: {
            position: "asc",
          },
        });

        return {
          thread: this.adaptDraftThread(thread),
          tweets: tweets.map((tweet) => this.adaptDraftTweet(tweet)),
        };
      })
    );

    return threadsWithTweets;
  }

  async getPaginatedDraftThreads(
    filters: ContentFilters & {
      personalOnly?: boolean;
      viewerUserId: string;
      isTeamAdmin?: boolean;
    },
    options: PaginationOptions = {}
  ): Promise<
    PaginatedResponse<{
      thread: DraftThread;
      tweets: DraftTweet[];
      author?: {
        name: string;
        username: string;
        profileImageUrl: string | null;
      };
    }>
  > {
    const page = options.page || 1;
    const limit = Math.min(options.limit || 10, 100);
    const skip = (page - 1) * limit;
    const orderBy = options.orderBy || "updatedAt";
    const orderDirection = options.orderDirection || "desc";

    const where: any = {};

    // Handle content visibility based on context
    if (filters.personalOnly) {
      // Personal content - only show viewer's content
      where.teamId = null;
      where.userId = filters.viewerUserId;
    } else if (filters.teamId) {
      // Team content
      where.teamId = filters.teamId;
      if (!filters.isTeamAdmin) {
        // Regular team member - only show their content
        where.userId = filters.viewerUserId;
      }
      // Team admin - show all team content (no userId filter)
    } else {
      // All content - show personal content + team content based on roles
      const [adminTeamIds, memberTeamIds] = await Promise.all([
        this.getUserAdminTeamIds(filters.viewerUserId),
        this.getUserTeamIds(filters.viewerUserId),
      ]);

      const conditions: WhereCondition[] = [
        { userId: filters.viewerUserId, teamId: null }, // Personal content
      ];

      if (memberTeamIds.length > 0) {
        conditions.push({
          AND: [
            { teamId: { in: memberTeamIds } },
            { userId: filters.viewerUserId },
          ],
        });
      }

      if (adminTeamIds.length > 0) {
        conditions.push({ teamId: { in: adminTeamIds } });
      }

      where.OR = conditions;
    }

    if (filters.slotId) where.slotId = filters.slotId;
    if (filters.campaignId) where.campaignId = filters.campaignId;
    if (filters.status) {
      if (Array.isArray(filters.status)) {
        where.status = { in: filters.status };
      } else {
        where.status = filters.status;
      }
    }

    const [threads, total] = await Promise.all([
      this.prisma.draft_threads.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
        include: {
          user: {
            select: {
              name: true,
              username: true,
              profileImageUrl: true,
            },
          },
        },
      }),
      this.prisma.draft_threads.count({ where }),
    ]);

    const threadsWithTweets = await Promise.all(
      threads.map(async (thread) => {
        const tweets = await this.prisma.draft_tweets.findMany({
          where: { threadId: thread.id },
          orderBy: { position: "asc" },
        });

        return {
          thread: this.adaptDraftThread(thread),
          tweets: tweets.map((tweet) => this.adaptDraftTweet(tweet)),
          author: thread.user,
        };
      })
    );

    const totalPages = Math.ceil(total / limit);

    return {
      data: threadsWithTweets,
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

  // Delete a draft thread and its associated tweets
  async deleteDraftThread(id: string, userId: string): Promise<void> {
    // Use a transaction to ensure atomic deletion
    await this.prisma.$transaction([
      // First, delete all tweets in the thread
      this.prisma.draft_tweets.deleteMany({
        where: {
          threadId: id,
        },
      }),
      // Then, delete the thread itself
      this.prisma.draft_threads.delete({
        where: {
          id: id,
          userId: userId,
        },
      }),
    ]);
  }

  async submitThreadForApproval(
    id: string,
    userId: string,
    approvalId: string
  ): Promise<void> {
    await this.prisma.draft_threads.update({
      where: {
        id,
        userId,
      },
      data: {
        status: "pending_approval",
        approvalId,
        updatedAt: new Date().toISOString(),
      },
    });
  }

  async requestRevisionForThread(id: string): Promise<void> {
    try {
      // Now update using just the id without userId constraint
      const thread = await this.prisma.draft_threads.update({
        where: {
          id,
        },
        data: {
          status: "draft",
          updatedAt: new Date().toISOString(),
        },
      });

      if (!thread) {
        throw new Error(`Thread with ID ${id} not found`);
      }
    } catch (error) {
      console.error(`Error approving thread ${id}:`, error);
      throw error;
    }
  }

  async approveThread(id: string, userId: string): Promise<void> {
    try {
      // First find the thread to get the correct userId
      const thread = await this.prisma.draft_threads.findUnique({
        where: {
          id,
        },
      });

      if (!thread) {
        throw new Error(`Thread with ID ${id} not found`);
      }

      // Now update using just the id without userId constraint
      await this.prisma.draft_threads.update({
        where: {
          id,
        },
        data: {
          status: "approved",
          approvedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(`Error approving thread ${id}:`, error);
      throw error;
    }
  }

  async rejectThread(
    id: string,
    userId: string,
    reason?: string
  ): Promise<void> {
    try {
      // First find the thread to get the correct userId
      const thread = await this.prisma.draft_threads.findUnique({
        where: {
          id,
        },
      });

      if (!thread) {
        throw new Error(`Thread with ID ${id} not found`);
      }

      // Now update using just the id without userId constraint
      await this.prisma.draft_threads.update({
        where: {
          id,
        },
        data: {
          status: "rejected",
          rejectedAt: new Date().toISOString(),
          rejectionReason: reason || null,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(`Error rejecting thread ${id}:`, error);
      throw error;
    }
  }

  // Get all team IDs where user has leadership role
  async getUserAdminTeamIds(userId: string): Promise<string[]> {
    const teamMembers = await this.prisma.team_members.findMany({
      where: { userId },
      select: {
        teamId: true,
        role: true,
      },
    });
    return teamMembers
      .filter((member) =>
        ["owner", "manager", "admin"].includes(member.role as TeamRole)
      )
      .map((member) => member.teamId);
  }

  // Get all team IDs where user is a member (not admin)
  async getUserTeamIds(userId: string): Promise<string[]> {
    const teamMembers = await this.prisma.team_members.findMany({
      where: { userId },
      select: {
        teamId: true,
        role: true,
      },
    });
    return teamMembers
      .filter((member) => !["admin", "owner"].includes(member.role as TeamRole))
      .map((member) => member.teamId);
  }
}

// Helper function to create the service with a singleton-like approach
export function createDraftThreadsService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaDraftThreadsService(client);
}
