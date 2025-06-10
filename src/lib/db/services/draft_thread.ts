import { DraftStatus, PrismaClient } from "@prisma/client";
import { DraftThread, DraftTweet } from "../schema";
import { notificationService } from "@/lib/db/services";
import { PaginatedResponse, PaginationOptions } from "./common";
// import { DraftStatus } from "@/types/tweet";

export interface ContentFilters {
  userId?: string;
  threadId?: string;
  teamId?: string;
  status?: DraftStatus | DraftStatus[];
  slotId?: string;
  campaignId?: string;
}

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
      tags: thread.tags ? JSON.parse(thread.tags) : [],
      userId: thread.userId,
      teamId: thread.teamId,
      checklist: thread.checklist ? JSON.parse(thread.checklist) : undefined,
      slotId: thread.slotId || undefined,
      campaignId: thread.campaignId || undefined,
    };
  }

  // Adapter method to convert Prisma tweet to DraftTweet
  private adaptDraftTweet(tweet: any): DraftTweet {
    // console.dir(tweet, { depth: null });

    return {
      id: tweet.id,
      content: tweet.content,
      media: tweet.mediaMetadata ? JSON.parse(tweet.mediaMetadata) : undefined,
      createdAt: tweet.createdAt,
      updatedAt: tweet.updatedAt,
      status: tweet.status,
      threadId: tweet.threadId || undefined,
      position: tweet.position || undefined,
      tags: tweet.tags ? JSON.parse(tweet.tags) : [],
      userId: tweet.userId,
      teamId: tweet.teamId,
      slotId: tweet.slotId || undefined,
      campaignId: tweet.campaignId || undefined,
    };
  }

  // // Convert status string to TweetStatus
  // private convertStatus(status: string): DraftStatus {
  //   const validStatuses: DraftStatus[] = [
  //     "draft",
  //     "scheduled",
  //     "published",
  //     "published_failed",
  //   ];
  //   return validStatuses.includes(status as DraftStatus)
  //     ? (status as DraftStatus)
  //     : "draft";
  // }

  // Save a draft thread with its tweets
  async saveDraftThread(
    thread: DraftThread,
    tweets: DraftTweet[]
  ): Promise<void> {
    // Use a transaction to ensure atomic operation
    await this.prisma.$transaction(async (prisma) => {
      // Save the thread
      await prisma.draft_threads.upsert({
        where: { id: thread.id },
        update: {
          tweetIds: JSON.stringify(thread.tweetIds),
          createdAt: thread.createdAt,
          updatedAt: thread.updatedAt,
          status: thread.status,
          tags: JSON.stringify(thread.tags || []),
          userId: thread.userId,
          teamId: thread.teamId || null,
          approvalId: thread.approvalId || null,
          approvedAt: thread.approvedAt || null,
          rejectedAt: thread.rejectedAt || null,
          rejectionReason: thread.rejectionReason || null,
          checklist: thread.checklist ? JSON.stringify(thread.checklist) : null,
          slotId: thread.slotId || null, // Update slotId
        },
        create: {
          id: thread.id,
          tweetIds: JSON.stringify(thread.tweetIds),
          createdAt: thread.createdAt,
          updatedAt: thread.updatedAt,
          status: thread.status,
          tags: JSON.stringify(thread.tags || []),
          userId: thread.userId,
          teamId: thread.teamId || null,
          approvalId: thread.approvalId || null,
          approvedAt: thread.approvedAt || null,
          rejectedAt: thread.rejectedAt || null,
          rejectionReason: thread.rejectionReason || null,
          checklist: thread.checklist ? JSON.stringify(thread.checklist) : null,
          slotId: thread.slotId || null, // Create with slotId
        },
      });

      // Save or update each tweet in the thread
      for (const tweet of tweets) {
        await prisma.draft_tweets.upsert({
          where: { id: tweet.id },
          update: {
            content: tweet.content,
            mediaMetadata: tweet.media ? JSON.stringify(tweet.media) : null,
            createdAt: tweet.createdAt,
            updatedAt: tweet.updatedAt,
            status: tweet.status,
            threadId: thread.id,
            position: tweet.position !== undefined ? tweet.position : null,
            tags: JSON.stringify(tweet.tags || []),
            userId: tweet.userId,
            teamId: thread.teamId || null, // Use thread's teamId
            slotId: thread.slotId || null, // Use thread's slotId for consistency
          },
          create: {
            id: tweet.id,
            content: tweet.content,
            mediaMetadata: tweet.media ? JSON.stringify(tweet.media) : null,
            createdAt: tweet.createdAt,
            updatedAt: tweet.updatedAt,
            status: tweet.status,
            threadId: thread.id,
            position: tweet.position !== undefined ? tweet.position : null,
            tags: JSON.stringify(tweet.tags || []),
            userId: tweet.userId,
            teamId: thread.teamId || null, // Use thread's teamId
            slotId: thread.slotId || null, // Use thread's slotId for consistency
          },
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
        userId: userId,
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
            userId: userId,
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
            userId: userId,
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
            userId: userId,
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

  async getPaginatedDraftTweets(
    filters: ContentFilters,
    options: PaginationOptions = {}
  ): Promise<PaginatedResponse<DraftTweet>> {
    const page = options.page || 1;
    const limit = Math.min(options.limit || 10, 100); // Cap at 100
    const skip = (page - 1) * limit;
    const orderBy = options.orderBy || "updatedAt";
    const orderDirection = options.orderDirection || "desc";

    const where: any = {};

    if (filters.userId) where.userId = filters.userId;
    if (filters.teamId) where.teamId = filters.teamId;
    if (filters.slotId) where.slotId = filters.slotId;
    if (filters.campaignId) where.campaignId = filters.campaignId;

    if (filters.status) {
      if (Array.isArray(filters.status)) {
        where.status = { in: filters.status };
      } else {
        where.status = filters.status;
      }
    }

    const [tweets, total] = await Promise.all([
      this.prisma.draft_tweets.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
      }),
      this.prisma.draft_tweets.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: tweets.map((tweet) => this.adaptDraftTweet(tweet)),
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

  async getPaginatedDraftThreads(
    filters: ContentFilters,
    options: PaginationOptions = {}
  ): Promise<PaginatedResponse<{ thread: DraftThread; tweets: DraftTweet[] }>> {
    const page = options.page || 1;
    const limit = Math.min(options.limit || 10, 100);
    const skip = (page - 1) * limit;
    const orderBy = options.orderBy || "updatedAt";
    const orderDirection = options.orderDirection || "desc";

    const where: any = {};

    if (filters.userId) where.userId = filters.userId;
    if (filters.teamId) where.teamId = filters.teamId;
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

  // Combined method for both tweets and threads
  async getPaginatedContent(
    filters: ContentFilters,
    options: PaginationOptions = {}
  ): Promise<
    PaginatedResponse<
      DraftTweet | { thread: DraftThread; tweets: DraftTweet[] }
    >
  > {
    const [tweetsResponse, threadsResponse] = await Promise.all([
      this.getPaginatedDraftTweets(
        { ...filters, threadId: undefined },
        options
      ),
      this.getPaginatedDraftThreads(filters, options),
    ]);

    // Merge and sort by updatedAt
    const allContent = [
      ...tweetsResponse.data.map((tweet) => ({
        type: "tweet" as const,
        data: tweet,
        updatedAt: tweet.updatedAt,
      })),
      ...threadsResponse.data.map((thread) => ({
        type: "thread" as const,
        data: thread,
        updatedAt: thread.thread.updatedAt,
      })),
    ];

    const orderDirection = options.orderDirection || "desc";
    allContent.sort((a, b) => {
      const aDate = new Date(a.updatedAt);
      const bDate = new Date(b.updatedAt);
      return orderDirection === "desc"
        ? bDate.getTime() - aDate.getTime()
        : aDate.getTime() - bDate.getTime();
    });

    const page = options.page || 1;
    const limit = Math.min(options.limit || 10, 100);
    const skip = (page - 1) * limit;
    const paginatedContent = allContent.slice(skip, skip + limit);

    const total = allContent.length;
    const totalPages = Math.ceil(total / limit);

    return {
      data: paginatedContent.map((item) => item.data),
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
          userId: userId,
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

      // Parse the JSON array of tweet IDs
      const tweetIds = JSON.parse(thread.tweetIds);

      // Update all tweets in the thread to draft status
      await this.prisma.draft_tweets.updateMany({
        where: {
          id: { in: tweetIds },
        },
        data: {
          status: "draft",
          updatedAt: new Date().toISOString(),
        },
      });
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
}

// Helper function to create the service with a singleton-like approach
export function createDraftThreadsService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaDraftThreadsService(client);
}
