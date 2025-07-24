// New file: /lib/db/services/published_content.ts
import { PrismaClient } from "@prisma/client";
import { nanoid } from "nanoid";

export class PrismaPublishedContentService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // // Log a published tweet
  // async logPublishedTweet(
  //   sourceId: string,
  //   userId: string,
  //   twitterId: string,
  //   teamId?: string,
  //   transactionHash?: string,
  //   slotId?: string
  // ): Promise<void> {
  //   await this.prisma.published_content.create({
  //     data: {
  //       id: nanoid(),
  //       sourceId,
  //       userId,
  //       teamId: teamId || null,
  //       publishedAt: new Date().toISOString(),
  //       twitterIds: JSON.stringify([twitterId]), // Store as JSON array even for single tweets
  //       transactionHash: transactionHash || null,
  //       status: "published",
  //       slotId: slotId || null, // Store the slotId if provided
  //     },
  //   });
  // }

  // // Log a published thread
  // async logPublishedThread(
  //   sourceId: string,
  //   userId: string,
  //   twitterIds: string[],
  //   expectedCount: number,
  //   teamId?: string,
  //   transactionHash?: string,
  //   slotId?: string
  // ): Promise<void> {
  //   // Determine status based on number of successfully published tweets
  //   const status =
  //     twitterIds.length === 0
  //       ? "failed"
  //       : twitterIds.length < expectedCount
  //         ? "partial"
  //         : "published";

  //   await this.prisma.published_content.create({
  //     data: {
  //       id: nanoid(),
  //       sourceId,
  //       userId,
  //       teamId: teamId || null,
  //       publishedAt: new Date().toISOString(),
  //       twitterIds: JSON.stringify(twitterIds),
  //       transactionHash: transactionHash || null,
  //       status,
  //       slotId: slotId || null,
  //     },
  //   });
  // }

  // // Get published content by Twitter ID
  // async getByTwitterId(twitterId: string): Promise<any | null> {
  //   // Find any published content that includes this Twitter ID
  //   const publishedItems = await this.prisma.published_content.findMany();

  //   // Filter items where the twitterId is in the JSON array
  //   return publishedItems.find((item) => {
  //     const ids = JSON.parse(item.twitterIds);
  //     return ids.includes(twitterId);
  //   });
  // }

  // // Get published content by original source ID
  // async getBySourceId(sourceId: string): Promise<any | null> {
  //   return this.prisma.published_content.findFirst({
  //     where: {
  //       sourceId,
  //     },
  //   });
  // }
}

// Create and export a factory function
export function createPublishedContentService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaPublishedContentService(client);
}
