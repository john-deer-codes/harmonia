// src/services/auctionService.ts
import { prismaDb } from "@/lib/db/prisma_service";
import { v4 as uuidv4 } from "uuid";
import { PublicKey } from "@solana/web3.js";

export interface AuctionWithDetails {
  id: string;
  title: string;
  description: string;
  basePrice: number;
  currentPrice: number;
  startsAt: string;
  endsAt: string;
  status: string;
  category: string;
  slotDate: string;
  slotTime: string;
  expectedEngagement: number;
  creatorId: string;
  creatorUsername?: string;
  creatorFollowers?: number;
  bidsCount: number;
  isNftGated: boolean;
  nftCollectionId?: string;
  maxRevisions: number;
}

export class AuctionService {
  /**
   * Get active auctions with filters
   */
  static async getActiveAuctions(filters: {
    category?: string;
    creatorId?: string;
    minPrice?: number;
    maxPrice?: number;
    isNftGated?: boolean;
    nftCollectionId?: string;
    limit?: number;
    offset?: number;
  }): Promise<AuctionWithDetails[]> {
    try {
      // Build where clause for filters
      const whereClause: any = {
        status: "active",
      };

      if (filters.category) {
        whereClause.category = filters.category;
      }

      if (filters.creatorId) {
        whereClause.userId = filters.creatorId;
      }

      if (filters.minPrice !== undefined) {
        whereClause.basePrice = { gte: filters.minPrice };
      }

      if (filters.maxPrice !== undefined) {
        if (whereClause.basePrice) {
          whereClause.basePrice.lte = filters.maxPrice;
        } else {
          whereClause.basePrice = { lte: filters.maxPrice };
        }
      }

      if (filters.isNftGated !== undefined) {
        whereClause.nftRequired = filters.isNftGated;
      }

      if (filters.nftCollectionId) {
        whereClause.nftCollectionId = filters.nftCollectionId;
      }

      // Fetch auctions with related data
      const auctions = await prismaDb.auctions.findMany({
        where: whereClause,
        orderBy: { createdAt: "desc" },
        take: filters.limit || 10,
        skip: filters.offset || 0,
        include: {
          slot: true,
          user: {
            select: {
              username: true,
              profileImageUrl: true,
              // Add other needed fields
            },
          },
          _count: {
            select: { bids: true },
          },
        },
      });

      // Transform to the expected format
      return auctions.map((auction) => {
        // Calculate end time based on start time and duration
        const startDate = new Date(auction.startsAt);
        const endDate = new Date(startDate);
        endDate.setHours(endDate.getHours() + auction.duration);

        return {
          id: auction.id,
          title: auction.title,
          description: auction.description,
          basePrice: auction.basePrice,
          currentPrice: auction.highestBid || auction.basePrice,
          startsAt: auction.startsAt,
          endsAt: endDate.toISOString(),
          status: auction.status,
          category: auction.category,
          slotDate: auction.slot.specificDate || "",
          slotTime: auction.slot.startTime,
          expectedEngagement: auction.slot.expectedEngagement || 4.5,
          creatorId: auction.userId,
          creatorUsername: auction.user.username,
          creatorFollowers: 0, // Would need to be fetched from Twitter account data
          bidsCount: auction._count.bids,
          isNftGated: auction.nftRequired,
          nftCollectionId: auction.nftCollectionId || undefined,
          maxRevisions: auction.maxRevisions,
        };
      });
    } catch (error) {
      console.error("Error fetching active auctions:", error);
      throw error;
    }
  }

  /**
   * Get a specific auction by ID with all details
   */
  static async getAuctionById(
    auctionId: string
  ): Promise<AuctionWithDetails | null> {
    try {
      const auction = await prismaDb.auctions.findUnique({
        where: { id: auctionId },
        include: {
          slot: true,
          user: {
            select: {
              username: true,
              profileImageUrl: true,
              // Add other needed fields
            },
          },
          bids: {
            orderBy: { amount: "desc" },
            take: 1,
          },
          _count: {
            select: { bids: true },
          },
        },
      });

      if (!auction) {
        return null;
      }

      // Calculate end time based on start time and duration
      const startDate = new Date(auction.startsAt);
      const endDate = new Date(startDate);
      endDate.setHours(endDate.getHours() + auction.duration);

      return {
        id: auction.id,
        title: auction.title,
        description: auction.description,
        basePrice: auction.basePrice,
        currentPrice: auction.highestBid || auction.basePrice,
        startsAt: auction.startsAt,
        endsAt: endDate.toISOString(),
        status: auction.status,
        category: auction.category,
        slotDate: auction.slot.specificDate || "",
        slotTime: auction.slot.startTime,
        expectedEngagement: auction.slot.expectedEngagement || 4.5,
        creatorId: auction.userId,
        creatorUsername: auction.user.username,
        creatorFollowers: 0, // Would need to be fetched from Twitter account data
        bidsCount: auction._count.bids,
        isNftGated: auction.nftRequired,
        nftCollectionId: auction.nftCollectionId || undefined,
        maxRevisions: auction.maxRevisions,
      };
    } catch (error) {
      console.error(`Error fetching auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Place a bid on an auction
   */
  static async placeBid(
    auctionId: string,
    userId: string,
    amount: number,
    blockchainBidId: string,
    blockchainTxId: string
  ): Promise<boolean> {
    try {
      // Start a transaction to ensure data consistency
      await prismaDb.$transaction(async (tx) => {
        // 1. Get the auction to check if bid is valid
        const auction = await tx.auctions.findUnique({
          where: { id: auctionId },
          select: {
            id: true,
            status: true,
            basePrice: true,
            highestBid: true,
            highestBidderId: true,
            nftRequired: true,
            nftCollectionId: true,
          },
        });

        if (!auction) {
          throw new Error("Auction not found");
        }

        if (auction.status !== "active") {
          throw new Error("Auction is not active");
        }

        // 2. Validate bid amount
        const minimumBid = auction.highestBid
          ? auction.highestBid * 1.05 // 5% higher than current highest bid
          : auction.basePrice;

        if (amount < minimumBid) {
          throw new Error(`Bid must be at least ${minimumBid}`);
        }

        // 3. If the auction requires an NFT, we'd verify that here
        // This would typically be done on the blockchain side

        // 4. Create the bid record
        await tx.bids.create({
          data: {
            id: blockchainBidId,
            auctionId,
            userId,
            amount,
            blockchainTxId,
            status: "active",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        });

        // 5. If there was a previous highest bid, mark it as outbid
        if (auction.highestBidderId) {
          await tx.bids.updateMany({
            where: {
              auctionId,
              userId: auction.highestBidderId,
              status: "active",
            },
            data: {
              status: "outbid",
              updatedAt: new Date().toISOString(),
            },
          });

          // 6. Create a notification for the outbid user
          await tx.auction_notifications.create({
            data: {
              id: uuidv4(),
              userId: auction.highestBidderId,
              auctionId,
              type: "outbid",
              message: `You've been outbid on "${auction.id}"`,
              createdAt: new Date().toISOString(),
            },
          });
        }

        // 7. Update the auction with the new highest bid
        await tx.auctions.update({
          where: { id: auctionId },
          data: {
            highestBid: amount,
            highestBidderId: userId,
            updatedAt: new Date().toISOString(),
          },
        });

        // 8. Create a notification for the auction creator
        const auctionData = await tx.auctions.findUnique({
          where: { id: auctionId },
          select: { userId: true, title: true },
        });

        if (auctionData) {
          await tx.auction_notifications.create({
            data: {
              id: uuidv4(),
              userId: auctionData.userId,
              auctionId,
              type: "new_bid",
              message: `New bid of $${amount} on your auction "${auctionData.title}"`,
              createdAt: new Date().toISOString(),
            },
          });
        }
      });

      return true;
    } catch (error) {
      console.error(`Error placing bid on auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * End an auction (called by a scheduled job or manually)
   */
  static async endAuction(
    auctionId: string,
    blockchainTxId?: string
  ): Promise<boolean> {
    try {
      // Start a transaction to ensure data consistency
      await prismaDb.$transaction(async (tx) => {
        // 1. Get the auction
        const auction = await tx.auctions.findUnique({
          where: { id: auctionId },
          include: {
            slot: true,
          },
        });

        if (!auction) {
          throw new Error("Auction not found");
        }

        if (auction.status !== "active") {
          throw new Error("Auction is not in active state");
        }

        // 2. Update auction status
        await tx.auctions.update({
          where: { id: auctionId },
          data: {
            status: auction.highestBidderId ? "ended" : "cancelled",
            updatedAt: new Date().toISOString(),
            blockchainTxId,
          },
        });

        // 3. Update slot status
        await tx.user_slots.update({
          where: { id: auction.slotId },
          data: {
            status: auction.highestBidderId ? "filled" : "available",
            updatedAt: new Date().toISOString(),
          },
        });

        // 4. If there was a winner, create notifications
        if (auction.highestBidderId) {
          // Notification for winner
          await tx.auction_notifications.create({
            data: {
              id: uuidv4(),
              userId: auction.highestBidderId,
              auctionId,
              type: "auction_won",
              message: `You won the auction "${auction.title}"!`,
              createdAt: new Date().toISOString(),
            },
          });

          // Notification for creator
          await tx.auction_notifications.create({
            data: {
              id: uuidv4(),
              userId: auction.userId,
              auctionId,
              type: "auction_ended",
              message: `Your auction "${auction.title}" has ended with a winning bid!`,
              createdAt: new Date().toISOString(),
            },
          });

          // Update winning bid status
          await tx.bids.updateMany({
            where: {
              auctionId,
              userId: auction.highestBidderId,
              status: "active",
            },
            data: {
              status: "won",
              updatedAt: new Date().toISOString(),
            },
          });
        } else {
          // Notification for creator about no bids
          await tx.auction_notifications.create({
            data: {
              id: uuidv4(),
              userId: auction.userId,
              auctionId,
              type: "auction_no_bids",
              message: `Your auction "${auction.title}" has ended with no bids.`,
              createdAt: new Date().toISOString(),
            },
          });
        }
      });

      return true;
    } catch (error) {
      console.error(`Error ending auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Cancel an auction before it ends
   */
  static async cancelAuction(
    auctionId: string,
    userId: string,
    blockchainTxId?: string
  ): Promise<boolean> {
    try {
      // Start a transaction to ensure data consistency
      await prismaDb.$transaction(async (tx) => {
        // 1. Get the auction and verify ownership
        const auction = await tx.auctions.findUnique({
          where: { id: auctionId },
          include: {
            slot: true,
          },
        });

        if (!auction) {
          throw new Error("Auction not found");
        }

        if (auction.userId !== userId) {
          throw new Error("Not authorized to cancel this auction");
        }

        if (auction.status !== "active") {
          throw new Error("Auction is not in active state");
        }

        // 2. Update auction status
        await tx.auctions.update({
          where: { id: auctionId },
          data: {
            status: "cancelled",
            updatedAt: new Date().toISOString(),
            blockchainTxId,
          },
        });

        // 3. Update slot status back to available
        await tx.user_slots.update({
          where: { id: auction.slotId },
          data: {
            status: "available",
            auctionId: null,
            updatedAt: new Date().toISOString(),
          },
        });

        // 4. Mark all bids as refunded
        await tx.bids.updateMany({
          where: {
            auctionId,
            status: "active",
          },
          data: {
            status: "refunded",
            updatedAt: new Date().toISOString(),
          },
        });

        // 5. Create notifications for all bidders
        const activeBidders = await tx.bids.findMany({
          where: {
            auctionId,
            status: "refunded", // Just changed from active to refunded
          },
          select: {
            userId: true,
          },
          distinct: ["userId"],
        });

        for (const bidder of activeBidders) {
          await tx.auction_notifications.create({
            data: {
              id: uuidv4(),
              userId: bidder.userId,
              auctionId,
              type: "auction_cancelled",
              message: `The auction "${auction.title}" has been cancelled by the creator.`,
              createdAt: new Date().toISOString(),
            },
          });
        }
      });

      return true;
    } catch (error) {
      console.error(`Error cancelling auction ${auctionId}:`, error);
      throw error;
    }
  }
}
