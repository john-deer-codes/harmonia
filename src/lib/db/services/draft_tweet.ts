import { DraftStatus, PrismaClient } from "@prisma/client";
import { DraftTweet } from "../schema";
import { PaginatedResponse, PaginationOptions } from "./common";

export class PrismaDraftTweetsService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Adapter method to convert Prisma result to DraftTweet
  private adaptDraftTweet(tweet: any): DraftTweet {
    // console.log(" printing adapt tweet");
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
      checklist: tweet.checklist ? JSON.parse(tweet.checklist) : undefined,
      slotId: tweet.slotId || undefined,
      campaignId: tweet.campaignId || undefined,
    };
  }

  // Save a draft tweet
  async saveDraftTweet(tweet: DraftTweet): Promise<void> {
    await this.prisma.draft_tweets.upsert({
      where: { id: tweet.id },
      update: {
        content: tweet.content,
        mediaMetadata: tweet.media ? JSON.stringify(tweet.media) : null,
        createdAt: tweet.createdAt,
        updatedAt: tweet.updatedAt,
        status: tweet.status,
        threadId: tweet.threadId || null,
        position: tweet.position !== undefined ? tweet.position : null,
        tags: JSON.stringify(tweet.tags || []),
        userId: tweet.userId,
        teamId: tweet.teamId || null,
        approvalId: tweet.approvalId || null,
        approvedAt: tweet.approvedAt || null,
        rejectedAt: tweet.rejectedAt || null,
        rejectionReason: tweet.rejectionReason || null,
        checklist: tweet.checklist ? JSON.stringify(tweet.checklist) : null,
        slotId: tweet.slotId || null,
      },
      create: {
        id: tweet.id,
        content: tweet.content,
        mediaMetadata: tweet.media ? JSON.stringify(tweet.media) : null,
        createdAt: tweet.createdAt,
        updatedAt: tweet.updatedAt,
        status: tweet.status,
        threadId: tweet.threadId || null,
        position: tweet.position || null,
        tags: JSON.stringify(tweet.tags || []),
        userId: tweet.userId,
        teamId: tweet.teamId || null,
        approvalId: tweet.approvalId || null,
        approvedAt: tweet.approvedAt || null,
        rejectedAt: tweet.rejectedAt || null,
        rejectionReason: tweet.rejectionReason || null,
        checklist: tweet.checklist ? JSON.stringify(tweet.checklist) : null,
        slotId: tweet.slotId || null,
      },
    });
  }

  // Get a specific draft tweet
  async getDraftTweet(id: string, userId: string): Promise<DraftTweet | null> {
    const tweet = await this.prisma.draft_tweets.findUnique({
      where: {
        id: id,
        userId: userId,
      },
    });

    return tweet ? this.adaptDraftTweet(tweet) : null;
  }

  // Get user's draft tweets (without thread)
  async getUserDraftTweets(userId: string): Promise<DraftTweet[]> {
    const tweets = await this.prisma.draft_tweets.findMany({
      where: {
        userId: userId,
        threadId: null,
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    return tweets.map((tweet) => this.adaptDraftTweet(tweet));
  }

  async getUserDraftTweetsByTeam(
    userId: string,
    teamId: string
  ): Promise<DraftTweet[]> {
    const tweets = await this.prisma.draft_tweets.findMany({
      where: {
        userId: userId,
        teamId: teamId,
        // For regular users, only show their own unsubmitted drafts
        OR: [
          { status: { not: "pending_approval" } }, // Show approved/rejected but not pending
        ],
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    return tweets.map((tweet) => this.adaptDraftTweet(tweet));
  }

  async getTeamPendingApprovalTweets(teamId: string): Promise<DraftTweet[]> {
    const tweets = await this.prisma.draft_tweets.findMany({
      where: {
        teamId: teamId,
        status: "pending_approval",
        threadId: null, // Only standalone tweets
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    return tweets.map((tweet) => this.adaptDraftTweet(tweet));
  }

  async getAllUserSubmittedTweets(userId: string): Promise<DraftTweet[]> {
    const tweets = await this.prisma.draft_tweets.findMany({
      where: {
        userId: userId,
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    return tweets.map((tweet) => this.adaptDraftTweet(tweet));
  }

  // Delete a draft tweet
  async deleteDraftTweet(id: string, userId: string): Promise<void> {
    await this.prisma.draft_tweets.delete({
      where: {
        id: id,
        userId: userId,
      },
    });
  }

  // for submitting a tweet for approval
  async submitTweetForApproval(
    id: string,
    userId: string,
    approvalId: string
  ): Promise<void> {
    await this.prisma.draft_tweets.update({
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

  // Add methods for handling approval outcomes
  async requestRevisionForTweet(id: string): Promise<void> {
    try {
      // First find the tweet to make sure it exists
      const tweet = await this.prisma.draft_tweets.findUnique({
        where: {
          id,
        },
      });

      if (!tweet) {
        throw new Error(`Tweet with ID ${id} not found`);
      }

      // Now update using just the id without userId constraint
      await this.prisma.draft_tweets.update({
        where: {
          id,
        },
        data: {
          status: "draft",
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(`Error approving tweet ${id}:`, error);
      throw error;
    }
  }

  // Add methods for handling approval outcomes
  async approveTweet(id: string, userId: string): Promise<void> {
    try {
      // First find the tweet to make sure it exists
      const tweet = await this.prisma.draft_tweets.findUnique({
        where: {
          id,
        },
      });

      if (!tweet) {
        throw new Error(`Tweet with ID ${id} not found`);
      }

      // Now update using just the id without userId constraint
      await this.prisma.draft_tweets.update({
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
      console.error(`Error approving tweet ${id}:`, error);
      throw error;
    }
  }

  async rejectTweet(
    id: string,
    userId: string,
    reason?: string
  ): Promise<void> {
    try {
      // First find the tweet to make sure it exists
      const tweet = await this.prisma.draft_tweets.findUnique({
        where: {
          id,
        },
      });

      if (!tweet) {
        throw new Error(`Tweet with ID ${id} not found`);
      }

      // Now update using just the id without userId constraint
      await this.prisma.draft_tweets.update({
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
      console.error(`Error rejecting tweet ${id}:`, error);
      throw error;
    }
  }
}

// Helper function to create the service with a singleton-like approach
export function createDraftTweetsService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaDraftTweetsService(client);
}
