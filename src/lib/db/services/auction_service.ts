import { notificationService, sharedDraftsService } from "@/lib/services";
import { PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";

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
  creatorProfileImageUrl?: string;
  creatorFollowers?: number;
  bidsCount: number;
  isNftGated: boolean;
  nftCollectionId?: string;
  maxRevisions: number;
  blockchainAuctionId?: string;
  blockchainSlotId?: string;
  escrowAccount?: string;
}

export interface Bid {
  id: string;
  auctionId: string;
  userId: string;
  amount: number;
  blockchainTxId?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  username?: string;
  profileImageUrl?: string;
}

export interface CreateAuctionInput {
  userId: string;
  slotId: string;
  title: string;
  description: string;
  category: string;
  basePrice: number;
  startsAt: string;
  endsAt: string;
  duration: number;
  visibility: string;
  nftRequired: boolean;
  nftCollectionId?: string;
  maxRevisions: number;
  configHash: string;
  blockchainAuctionId?: string;
  blockchainSlotId?: string;
  escrowAccount?: string;
}

export interface UpdateAuctionInput {
  title?: string;
  description?: string;
  category?: string;
  basePrice?: number;
  status?: string;
  highestBid?: number;
  highestBidderId?: string;
  blockchainTxId?: string;
}

export class PrismaAuctionService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Get active auctions with filters
   */
  async getActiveAuctions(filters: {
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
      const auctions = await this.prisma.auctions.findMany({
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

        // Extract hours and minutes from the float
        const hours = Math.floor(auction.duration);
        const minutes = Math.round((auction.duration - hours) * 60);

        // Add hours and minutes separately
        endDate.setHours(endDate.getHours() + hours);
        endDate.setMinutes(endDate.getMinutes() + minutes);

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
          creatorProfileImageUrl: auction.user.profileImageUrl,
          bidsCount: auction._count.bids,
          isNftGated: auction.nftRequired,
          nftCollectionId: auction.nftCollectionId || undefined,
          maxRevisions: auction.maxRevisions,
          blockchainAuctionId: auction.blockchainTxId,
          blockchainSlotId: auction.slot.blockchainSlotId,
          escrowAccount: auction.escrowAccount,
        } as AuctionWithDetails;
      });
    } catch (error) {
      console.error("Error fetching active auctions:", error);
      throw error;
    }
  }

  /**
   * Get a specific auction by ID with all details
   */
  async getAuctionById(auctionId: string): Promise<AuctionWithDetails | null> {
    try {
      // console.log(" auction id in get auction by id", auctionId);
      const auction = await this.prisma.auctions.findUnique({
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

      // console.log(" auction found by id in get auction by id", auctionId);

      if (!auction) {
        return null;
      }

      // console.log(" acution id in get auction by id", auction);

      // Calculate end time based on start time and duration
      const startDate = new Date(auction.startsAt);
      const endDate = new Date(startDate);

      // Extract hours and minutes from the float
      const hours = Math.floor(auction.duration);
      const minutes = Math.round((auction.duration - hours) * 60);

      // Add hours and minutes separately
      endDate.setHours(endDate.getHours() + hours);
      endDate.setMinutes(endDate.getMinutes() + minutes);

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
        creatorProfileImageUrl: auction.user.profileImageUrl ?? undefined,
        bidsCount: auction._count.bids,
        isNftGated: auction.nftRequired,
        nftCollectionId: auction.nftCollectionId || undefined,
        maxRevisions: auction.maxRevisions,
        blockchainAuctionId: auction.blockchainTxId ?? undefined,
        blockchainSlotId: auction.slot.blockchainSlotId ?? undefined,
        escrowAccount: auction.escrowAccount ?? undefined,
      };
    } catch (error) {
      console.error(`Error fetching auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Get bids for an auction
   */
  async getAuctionBids(auctionId: string): Promise<Bid[]> {
    try {
      const bids = await this.prisma.bids.findMany({
        where: { auctionId },
        orderBy: { amount: "desc" },
        include: {
          user: {
            select: {
              username: true,
              profileImageUrl: true,
            },
          },
        },
      });

      return bids.map(
        (bid) =>
          ({
            id: bid.id,
            auctionId: bid.auctionId,
            userId: bid.userId,
            amount: bid.amount,
            blockchainTxId: bid.blockchainTxId || undefined,
            status: bid.status,
            createdAt: bid.createdAt,
            updatedAt: bid.updatedAt,
            username: bid.user.username,
            profileImageUrl: bid.user.profileImageUrl,
          }) as Bid
      );
    } catch (error) {
      console.error(`Error fetching bids for auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Create a new auction
   */
  async createAuction(input: CreateAuctionInput): Promise<string> {
    try {
      // Start a transaction to ensure data consistency
      const result = await this.prisma.$transaction(async (tx) => {
        const slot = await tx.user_slots.findFirst({
          // where: { blockchainSlotId: input.slotId },
          where: { blockchainSlotId: input.blockchainSlotId },
        });

        // console.log(" found slot: ", slot);

        if (!slot) {
          throw new Error("Slot not found");
        }

        if (slot.status !== "available") {
          throw new Error("Slot is not available for auction");
        }

        if (slot.userId !== input.userId) {
          throw new Error("You do not own this slot");
        }

        // 2. Create the auction
        const auction = await tx.auctions.create({
          data: {
            id: uuidv4(),
            // id: input.slotId || uuidv4(),
            userId: input.userId,
            slotId: input.slotId,
            title: input.title,
            description: input.description,
            category: input.category,
            basePrice: input.basePrice,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            duration: input.duration,
            visibility: input.visibility,
            nftRequired: input.nftRequired,
            nftCollectionId: input.nftCollectionId,
            maxRevisions: input.maxRevisions,
            status: "active",
            escrowAccount: input.escrowAccount,
            blockchainTxId: input.blockchainAuctionId,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        });

        // console.log(" done creating auction ");

        // 3. Update the slot status
        await tx.user_slots.update({
          where: { id: slot.id },
          data: {
            status: "auctioned",
            auctionId: auction.id,
            blockchainSlotId: input.blockchainSlotId || slot.blockchainSlotId,
            updatedAt: new Date().toISOString(),
          },
        });

        // Once the auction is created, send a notification
        const auctionDetails = await this.getAuctionById(auction.id);
        if (auctionDetails) {
          await notificationService.createAuctionCreatedNotification(
            auctionDetails
          );
        }

        return auction.id;
      });

      return result;
    } catch (error) {
      console.error("Error creating auction:", error);
      throw error;
    }
  }

  /**
   * Update the blockchain ID for an auction
   */
  async updateBlockchainId(
    auctionId: string,
    blockchainAuctionId: string
  ): Promise<void> {
    try {
      await this.prisma.auctions.update({
        where: { id: auctionId },
        data: {
          blockchainTxId: blockchainAuctionId,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(
        `Error updating blockchain ID for auction ${auctionId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Update the escrow account for an auction
   */
  async updateEscrowAccount(
    auctionId: string,
    escrowAccount: string
  ): Promise<void> {
    try {
      await this.prisma.auctions.update({
        where: { id: auctionId },
        data: {
          escrowAccount: escrowAccount,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(
        `Error updating escrow account for auction ${auctionId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Update an auction's status
   */
  async updateAuctionStatus(auctionId: string, status: string): Promise<void> {
    try {
      await this.prisma.auctions.update({
        where: { id: auctionId },
        data: {
          status,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(`Error updating status for auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Update an auction's details
   */
  async updateAuction(
    auctionId: string,
    data: UpdateAuctionInput
  ): Promise<void> {
    try {
      await this.prisma.auctions.update({
        where: { id: auctionId },
        data: {
          ...data,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(`Error updating auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Place a bid on an auction
   */
  async placeBid(
    auctionId: string,
    userId: string,
    amount: number,
    blockchainBidId: string,
    blockchainTxId: string
  ): Promise<boolean> {
    try {
      // Start a transaction to ensure data consistency
      await this.prisma.$transaction(async (tx) => {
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

        // 3. Mark ALL existing active bids for this auction as outbid
        // This ensures there will be only one active bid at a time
        const previousHighestBidderId = auction.highestBidderId;
        await tx.bids.updateMany({
          where: {
            auctionId,
            status: "active",
          },
          data: {
            status: "outbid",
            updatedAt: new Date().toISOString(),
          },
        });

        // 4. If there was a previous highest bidder that's not the current bidder,
        // create an outbid notification for them
        if (previousHighestBidderId && previousHighestBidderId !== userId) {
          // Create outbid notification
          const auctionDetails = await this.getAuctionById(auctionId);
          if (auctionDetails) {
            await notificationService.createOutbidNotification(
              auctionDetails,
              previousHighestBidderId,
              amount
            );
          }
        }

        // 5. Now create the new bid with active status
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

        // 6. Update the auction with the new highest bid
        await tx.auctions.update({
          where: { id: auctionId },
          data: {
            highestBid: amount,
            highestBidderId: userId,
            updatedAt: new Date().toISOString(),
          },
        });

        // 7. Create a notification for the auction creator
        const auctionData = await tx.auctions.findUnique({
          where: { id: auctionId },
          select: { userId: true, title: true },
        });

        if (auctionData) {
          await notificationService.createNewBidNotification(
            auctionData.userId,
            auctionId,
            amount,
            auctionData.title
          );
        }
      });

      return true;
    } catch (error) {
      console.error(`Error placing bid on auction ${auctionId}:`, error);
      throw error;
    }
  }
  // async placeBid(
  //   auctionId: string,
  //   userId: string,
  //   amount: number,
  //   blockchainBidId: string,
  //   blockchainTxId: string
  // ): Promise<boolean> {
  //   try {
  //     // Start a transaction to ensure data consistency
  //     await this.prisma.$transaction(async (tx) => {
  //       // 1. Get the auction to check if bid is valid
  //       const auction = await tx.auctions.findUnique({
  //         where: { id: auctionId },
  //         select: {
  //           id: true,
  //           status: true,
  //           basePrice: true,
  //           highestBid: true,
  //           highestBidderId: true,
  //           nftRequired: true,
  //           nftCollectionId: true,
  //         },
  //       });

  //       if (!auction) {
  //         throw new Error("Auction not found");
  //       }

  //       if (auction.status !== "active") {
  //         throw new Error("Auction is not active");
  //       }

  //       // 2. Validate bid amount
  //       const minimumBid = auction.highestBid
  //         ? auction.highestBid * 1.05 // 5% higher than current highest bid
  //         : auction.basePrice;

  //       if (amount < minimumBid) {
  //         throw new Error(`Bid must be at least ${minimumBid}`);
  //       }

  //       // 3. If the auction requires an NFT, we'd verify that here
  //       // This would typically be done on the blockchain side

  //       // 4. Create the bid record
  //       await tx.bids.create({
  //         data: {
  //           id: blockchainBidId,
  //           auctionId,
  //           userId,
  //           amount,
  //           blockchainTxId,
  //           status: "active",
  //           createdAt: new Date().toISOString(),
  //           updatedAt: new Date().toISOString(),
  //         },
  //       });

  //       // 5. If there was a previous highest bid, mark it as outbid
  //       if (auction.highestBidderId) {
  //         await tx.bids.updateMany({
  //           where: {
  //             auctionId,
  //             userId: auction.highestBidderId,
  //             status: "active",
  //           },
  //           data: {
  //             status: "outbid",
  //             updatedAt: new Date().toISOString(),
  //           },
  //         });

  //         // Create outbid notification - existing auction_notifications will remain
  //         // for backwards compatibility, but we'll add the new notifications too
  //         const auctionDetails = await this.getAuctionById(auctionId);
  //         if (auctionDetails) {
  //           await notificationService.createOutbidNotification(
  //             auctionDetails,
  //             auction.highestBidderId,
  //             amount
  //           );
  //         }
  //       }

  //       // 7. Update the auction with the new highest bid
  //       await tx.auctions.update({
  //         where: { id: auctionId },
  //         data: {
  //           highestBid: amount,
  //           highestBidderId: userId,
  //           updatedAt: new Date().toISOString(),
  //         },
  //       });

  //       // 8. Create a notification for the auction creator
  //       const auctionData = await tx.auctions.findUnique({
  //         where: { id: auctionId },
  //         select: { userId: true, title: true },
  //       });

  //       if (auctionData) {
  //         await notificationService.createNewBidNotification(
  //           auctionData.userId,
  //           auctionId,
  //           amount,
  //           auctionData.title
  //         );
  //       }
  //     });

  //     return true;
  //   } catch (error) {
  //     console.error(`Error placing bid on auction ${auctionId}:`, error);
  //     throw error;
  //   }
  // }

  /**
   * End an auction (called by a scheduled job or manually)
   */
  // Inside auction_service.ts - modify the endAuction method
  async endAuction(
    auctionId: string,
    blockchainTxId?: string
  ): Promise<boolean> {
    try {
      // Start a transaction to ensure data consistency
      await this.prisma.$transaction(async (tx) => {
        // 1. Get the auction
        const auction = await tx.auctions.findUnique({
          where: { id: auctionId },
          include: {
            slot: true,
            bids: {
              where: { status: "active" },
              orderBy: { amount: "desc" },
              take: 1,
            },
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
        const slot = await tx.user_slots.update({
          where: { blockchainSlotId: auction.slotId },
          data: {
            status: auction.highestBidderId ? "filled" : "available",
            updatedAt: new Date().toISOString(),
          },
        });

        // console.log(" there's an issue here?");
        // console.log(auction);

        // 4. If there was a winner, create a won_bid entry and notifications
        if (auction.highestBidderId && auction.bids.length > 0) {
          const winningBid = auction.bids[0];

          // Create won_bid entry
          const wonBid = await tx.won_bids.create({
            data: {
              id: uuidv4(),
              bidId: winningBid.id,
              auctionId: auction.id,
              slotId: auction.slotId,
              creatorId: auction.userId,
              buyerId: auction.highestBidderId,
              slotDate: auction.slot.specificDate || "",
              slotTime: auction.slot.startTime,
              maxRevisions: auction.maxRevisions,
              revisionsUsed: 0,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          });

          // lol
          const tweetId = `tweet-${uuidv4()}`;

          // We'll need to create a default draft thread first
          await tx.draft_tweets.create({
            data: {
              id: tweetId,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              status: "draft",
              content: `This tweet is how you start writing for ${auction.title} Slot that you won`,
              tags: JSON.stringify([]),
              userId: auction.highestBidderId, // User is the owner of the draft;
              teamId: null,
              slotId: slot.id,
            },
          });

          ////
          const draftId = `thread-${uuidv4()}`;
          await tx.draft_threads.create({
            data: {
              id: draftId,
              tweetIds: JSON.stringify([tweetId]),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              status: "draft",
              tags: JSON.stringify([]),
              userId: auction.highestBidderId, // User is the owner of the draft;
              // userId: auction.userId, // Creator is the owner of the draft
              teamId: null,
              slotId: slot.id,
            },
          });

          // Now create the shared draft for this won bid and link it
          const sharedDraft =
            await sharedDraftsService.createSharedDraftForWonBid(
              draftId,
              auction.userId, // creator
              auction.highestBidderId, // buyer
              auction.slotId
            );

          // Link the shared draft to the won bid
          await tx.won_bids.update({
            where: { id: wonBid.id },
            data: {
              sharedDraftId: sharedDraft.id,
              updatedAt: new Date().toISOString(),
            },
          });

          //

          // Send notifications
          const auctionDetails = await this.getAuctionById(auctionId);
          if (auctionDetails) {
            await notificationService.createAuctionWonNotification(
              auctionDetails,
              auction.highestBidderId,
              sharedDraft.accessToken
            );

            await notificationService.createAuctionEndedNotification(
              auctionDetails,
              true // has winner
            );
          }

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
          const auctionDetails = await this.getAuctionById(auctionId);
          if (auctionDetails) {
            await notificationService.createAuctionEndedNotification(
              auctionDetails,
              false // no winner
            );
          }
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
  async cancelAuction(
    auctionId: string,
    userId: string,
    blockchainTxId?: string
  ): Promise<boolean> {
    try {
      // Start a transaction to ensure data consistency
      await this.prisma.$transaction(async (tx) => {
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
          const auctionDetails = await this.getAuctionById(auctionId);
          if (auctionDetails) {
            await notificationService.createAuctionCancelledNotification(
              auctionDetails,
              bidder.userId
            );
          }
        }
      });

      return true;
    } catch (error) {
      console.error(`Error cancelling auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Generate a hash for auction configuration
   */
  async generateConfigHash(auctionData: {
    title: string;
    description: string;
    basePrice: number;
    slotId: string;
    startsAt: string;
    duration: number;
    nftRequired: boolean;
    nftCollectionId?: string;
    maxRevisions: number;
  }): Promise<string> {
    try {
      // Create a string representation of the auction configuration
      const auctionConfig = JSON.stringify({
        title: auctionData.title,
        description: auctionData.description,
        basePrice: auctionData.basePrice,
        slotId: auctionData.slotId,
        startsAt: auctionData.startsAt,
        duration: auctionData.duration,
        nftRequired: auctionData.nftRequired,
        nftCollectionId: auctionData.nftCollectionId,
        maxRevisions: auctionData.maxRevisions,
      });

      // Create a hash using the crypto API
      const encoder = new TextEncoder();
      const data = encoder.encode(auctionConfig);
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);

      // Convert hash to hex string
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      return hashHex;
    } catch (error) {
      console.error("Error generating config hash:", error);
      // Fallback to a random string (only for development)
      return (
        Math.random().toString(36).substring(2, 15) +
        Math.random().toString(36).substring(2, 15)
      );
    }
  }

  /**
   * Find all auctions that are still marked as active but have ended based on their endsAt timestamp
   * @param beforeTime Optional ISO string timestamp to check auctions that ended before a specific time
   * @returns Array of auction IDs that need to be ended
   */
  async findExpiredActiveAuctions(beforeTime?: string): Promise<string[]> {
    try {
      // Use the provided time or default to current time
      const endTimeThreshold = beforeTime || new Date().toISOString();

      // Find auctions that are still active but have passed their end time
      const expiredAuctions = await this.prisma.auctions.findMany({
        where: {
          status: "active",
          endsAt: {
            lt: endTimeThreshold, // less than the threshold time
          },
        },
        select: {
          id: true,
        },
      });

      // Return just the IDs for processing
      return expiredAuctions.map((auction) => auction.id);
    } catch (error) {
      console.error("Error finding expired active auctions:", error);
      throw error;
    }
  }

  async activateAuction(auctionId: string): Promise<void> {
    try {
      // Update auction status to active
      await this.prisma.auctions.update({
        where: { id: auctionId },
        data: {
          status: "active",
          updatedAt: new Date().toISOString(),
        },
      });

      // Send activation notification
      const auctionDetails = await this.getAuctionById(auctionId);
      if (auctionDetails) {
        await notificationService.createAuctionActivatedNotification(
          auctionDetails
        );
      }
    } catch (error) {
      console.error(`Error activating auction ${auctionId}:`, error);
      throw error;
    }
  }

  async findInactiveAuctionsToActivate(): Promise<string[]> {
    const now = new Date().toISOString();
    const auctions = await this.prisma.auctions.findMany({
      where: {
        status: "inactive",
        startsAt: {
          lte: now,
        },
      },
      select: {
        id: true,
      },
    });

    return auctions.map((auction) => auction.id);
  }
}

// Helper function to create the service with a singleton-like approach
export function createAuctionService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaAuctionService(client);
}
