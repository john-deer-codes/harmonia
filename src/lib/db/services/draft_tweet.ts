import { DraftStatus, PrismaClient } from "@prisma/client";
import { DraftTweet } from "../schema";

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
      media: tweet.mediaMetadata,
      createdAt: tweet.createdAt,
      updatedAt: tweet.updatedAt,
      threadId: tweet.threadId,
      position: tweet.position,
    };
  }

  // Save a draft tweet
  async saveDraftTweet(tweet: DraftTweet): Promise<void> {
    await this.prisma.draft_tweets.upsert({
      where: { id: tweet.id },
      update: {
        content: tweet.content,
        mediaMetadata: tweet.media ? JSON.stringify(tweet.media) : undefined,
        createdAt: tweet.createdAt,
        updatedAt: tweet.updatedAt,
        threadId: tweet.threadId,
        position: tweet.position,
      },
      create: {
        id: tweet.id,
        content: tweet.content,
        mediaMetadata: tweet.media ? JSON.stringify(tweet.media) : undefined,
        createdAt: tweet.createdAt,
        updatedAt: tweet.updatedAt,
        threadId: tweet.threadId,
        position: tweet.position,
      },
    });
  }

  // Get a specific draft tweet
  async getDraftTweet(id: string): Promise<DraftTweet | null> {
    const tweet = await this.prisma.draft_tweets.findUnique({
      where: {
        id: id,
      },
    });

    return tweet ? this.adaptDraftTweet(tweet) : null;
  }

  // Delete a draft tweet
  async deleteDraftTweet(id: string, userId: string): Promise<void> {
    await this.prisma.draft_tweets.delete({
      where: {
        id: id,
      },
    });
  }
}

// Helper function to create the service with a singleton-like approach
export function createDraftTweetsService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaDraftTweetsService(client);
}
