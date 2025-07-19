import { PrismaClient, RetweetStatus } from "@prisma/client";

export interface RetweetInput {
  draftId: string;
  teamId: string;
  createdAtRef: Date;
  scheduledFor: Date;
  status?: RetweetStatus; // scheduled, completed, failed, cancelled
  error?: string;
  metadata?: any;
}

export class PrismaRetweetsService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Create multiple retweet records for a draft_team_post from an array of retweet settings
   */
  async createRetweetsForDraftTeamPost(
    draftId: string,
    teamId: string,
    createdAtRef: Date,
    retweets: Array<{
      scheduledFor: Date;
      metadata?: any;
    }>
  ) {
    if (!retweets || retweets.length === 0) return [];
    // First, delete all existing retweets for this draft_team_post
    await this.prisma.retweets.deleteMany({
      where: { draftId, teamId, createdAtRef },
    });
    const records = retweets.map((rt) => ({
      draftId,
      teamId,
      createdAtRef,
      scheduledFor: rt.scheduledFor,
      status: RetweetStatus.scheduled,
      metadata: rt.metadata || {},
    }));
    return this.prisma.retweets.createMany({ data: records });
  }

  /**
   * Add more retweets to an existing draft_team_post
   */
  async addRetweetsToDraftTeamPost(
    draftId: string,
    teamId: string,
    createdAtRef: Date,
    newRetweets: Array<{
      scheduledFor: Date;
      metadata?: any;
    }>
  ) {
    return this.createRetweetsForDraftTeamPost(
      draftId,
      teamId,
      createdAtRef,
      newRetweets
    );
  }

  /**
   * Get all retweets for a draft_team_post
   */
  async getRetweetsForDraftTeamPost(
    draftId: string,
    teamId: string,
    createdAtRef: Date
  ) {
    return this.prisma.retweets.findMany({
      where: { draftId, teamId, createdAtRef },
      orderBy: { scheduledFor: "asc" },
    });
  }

  /**
   * Update retweet status (e.g., after execution)
   */
  async updateRetweetStatus(
    retweetId: string,
    status: RetweetStatus,
    executedAt?: Date,
    error?: string
  ) {
    return this.prisma.retweets.update({
      where: { id: retweetId },
      data: {
        status,
        executedAt: executedAt || undefined,
        error: error || undefined,
      },
    });
  }

  /**
   * Get all pending retweets with draft, team, and owner social info
   * Returns: retweet id, draftId, teamId, createdAtRef, scheduledFor, provider, platformPostIds, team owner tokens
   */
  async getPendingRetweetsWithOwnerTokens(time?: Date) {
    const now = time || new Date();
    return this.prisma.retweets.findMany({
      where: {
        scheduledFor: { lte: now },
        executedAt: null,
        status: RetweetStatus.scheduled,
      },
      orderBy: { scheduledFor: "asc" },
      include: {
        draft_team_post: {
          include: {
            draft: true,
            team: {
              include: {
                owner: true,
              },
            },
          },
        },
      },
    });
  }

  /**
   * Execute all pending retweets in parallel, update status
   * (Stub: replace with actual retweet logic)
   */
  async executePendingRetweets(time?: Date) {
    const pending = await this.getPendingRetweetsWithOwnerTokens(time);
    // Map to execution payloads
    const executions = pending.map(async (retweet) => {
      const retweetId = retweet.id;
      const draft_team_post = retweet.draft_team_post;
      if (!draft_team_post) {
        await this.updateRetweetStatus(
          retweetId,
          RetweetStatus.failed,
          new Date(),
          "Missing draft_team_post relation"
        );
        return {
          retweetId,
          status: RetweetStatus.failed,
          error: "Missing draft_team_post relation",
        };
      }
      const draft = draft_team_post.draft;
      const team = draft_team_post.team;
      const owner = team?.owner;
      let platformPostId: string | undefined = undefined;
      const platformPostIds = draft_team_post.platformPostIds;
      if (platformPostIds != null) {
        if (Array.isArray(platformPostIds) && platformPostIds.length > 0) {
          if (typeof platformPostIds[0] === "string") {
            platformPostId = platformPostIds[0];
          }
        } else if (typeof platformPostIds === "string" && platformPostIds) {
          try {
            const arr = JSON.parse(platformPostIds);
            if (
              Array.isArray(arr) &&
              arr.length > 0 &&
              typeof arr[0] === "string"
            ) {
              platformPostId = arr[0];
            } else if (typeof platformPostIds === "string") {
              platformPostId = platformPostIds;
            }
          } catch {
            if (typeof platformPostIds === "string") {
              platformPostId = platformPostIds;
            }
          }
        }
      } // else leave as undefined
      // Example: get tokens
      const accessToken = owner?.accessToken;
      const refreshToken = owner?.refreshToken;
      // TODO: Implement actual retweet logic here, using platformPostId
      let status: RetweetStatus = RetweetStatus.completed;
      let error: string | undefined = undefined;
      try {
        // await doRetweet({ provider, platformPostId, accessToken, ... })
        // Simulate success
      } catch (e: any) {
        status = RetweetStatus.failed;
        error = e?.message || "Unknown error";
      }
      // Commit status back to DB
      await this.updateRetweetStatus(retweetId, status, new Date(), error);
      return { retweetId, status, error };
    });
    // Run all in parallel
    return Promise.all(executions);
  }
}

export function createRetweetsService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaRetweetsService(client);
}
